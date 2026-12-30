import { NextResponse } from 'next/server';
import { AI_DAILY_CAP, aiVisible } from '@/lib/ai/config';
import { askClaude } from '@/lib/ai/client';
import {
  answersSchema, applyReview, buildPlan, buildReview, catalogFor, planPrompt, planSchema, PLAN_SYSTEM,
  REVIEW_MIN_LOGS, REVIEW_SYSTEM, REVIEW_WINDOW_DAYS, reviewItems, reviewPrompt, reviewSchema,
  type AiPlan, type AiReview, type StoredDay,
} from '@/lib/ai/plan';
import { activateSoloWorkout } from '@/lib/solo-workout';
import { isCrossOrigin } from '@/lib/same-origin';
import { createAdminClient, createClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';
export const maxDuration = 300;

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });
const KNOWN: Record<string, number> = { FORBIDDEN: 403, PAID_ONLY: 402, LIMIT_REACHED: 429, TOO_MANY: 429, APP_BUSY: 503, IN_PROGRESS: 409 };

// POST /api/ia   só para quem treina sem personal
//   { acao: 'criar', respostas, apto: true }   monta um treino e guarda em ai_requests
//   { acao: 'revisar' }                        sugere ajustes no treino atual
//   { acao: 'aplicar', id }                    usa o treino montado ou os ajustes da revisão
// Vai para a IA só o que está em planPrompt e reviewPrompt: sem nome, e-mail, comentário ou texto livre.
export async function POST(request: Request) {
  if (isCrossOrigin(request)) return fail('CROSS_ORIGIN', 403);
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return fail('UNAUTHENTICATED', 401);
  if (!(await aiVisible(supabase, user.id))) return fail('NOT_CONFIGURED', 503);
  const body = await request.json().catch(() => ({}));
  const admin = createAdminClient();

  if (body.acao === 'aplicar') {
    const { data: ready } = await supabase
      .from('ai_requests')
      .select('id, kind, workout_id, result')
      .eq('id', String(body.id))
      .eq('status', 'pronto')
      .maybeSingle();
    if (!ready) return fail('NOT_FOUND', 404);
    // As gravações usam a sessão da pessoa: o banco confere que o treino é dela.
    if (ready.kind === 'criar') {
      const { data: student } = await supabase.from('students').select('id').eq('profile_id', user.id).eq('personal_id', user.id).maybeSingle();
      if (!student) return fail('FORBIDDEN', 403);
      const plan = ready.result as AiPlan;
      const { error } = await activateSoloWorkout(supabase, { userId: user.id, studentId: student.id, name: plan.title, days: plan.days });
      if (error) return fail('FAILED', 500);
    } else {
      const { data: workout } = await supabase.from('workouts').select('id, days').eq('id', ready.workout_id!).eq('personal_id', user.id).maybeSingle();
      if (!workout) return fail('NOT_FOUND', 404);
      const days = applyReview((workout.days as StoredDay[]) ?? [], (ready.result as AiReview).changes);
      const { error } = await supabase.from('workouts').update({ days: days as any }).eq('id', workout.id);
      if (error) return fail('FAILED', 500);
    }
    await admin.from('ai_requests').update({ status: 'usado' }).eq('id', ready.id);
    return NextResponse.json({ ok: true });
  }

  let input: object = {};
  let workoutId: string | null = null;
  let run: () => Promise<{ result: object | null; model: string; inputTokens: number; outputTokens: number }>;

  if (body.acao === 'criar') {
    const parsed = answersSchema.safeParse(body.respostas);
    if (!parsed.success || body.apto !== true) return fail('INVALID_PAYLOAD', 400);
    const answers = parsed.data;
    const { data: library } = await supabase.from('exercises').select('id, name, category, muscle_group, equipment').eq('is_public', true).order('name');
    const catalog = catalogFor(answers, library ?? []);
    if (catalog.length < 8) return fail('FAILED', 500);
    input = answers;
    run = async () => {
      const { output, ...usage } = await askClaude({ system: PLAN_SYSTEM, prompt: planPrompt(answers, catalog), schema: planSchema });
      return { ...usage, result: buildPlan(output, answers, catalog, () => crypto.randomUUID()) };
    };
  } else if (body.acao === 'revisar') {
    const { data: workout } = await supabase
      .from('workouts')
      .select('id, days')
      .eq('personal_id', user.id)
      .eq('is_active', true)
      .eq('is_extra', false)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!workout) return fail('NOT_FOUND', 404);
    const since = new Date(Date.now() - REVIEW_WINDOW_DAYS * 86_400_000).toISOString();
    const { data: logs } = await supabase
      .from('workout_logs')
      .select('day_key, completed_at, pse, loads')
      .eq('workout_id', workout.id)
      .gte('completed_at', since)
      .order('completed_at', { ascending: false })
      .limit(40);
    if ((logs?.length ?? 0) < REVIEW_MIN_LOGS) return fail('NOT_ENOUGH', 400);
    const days = (workout.days as StoredDay[]) ?? [];
    const items = reviewItems(days, logs!);
    workoutId = workout.id;
    run = async () => {
      const { output, ...usage } = await askClaude({ system: REVIEW_SYSTEM, prompt: reviewPrompt(days, items, logs!), schema: reviewSchema });
      return { ...usage, result: buildReview(output, items) };
    };
  } else {
    return fail('INVALID_PAYLOAD', 400);
  }

  const { data: id, error } = await admin.rpc('ai_start', {
    p_profile: user.id, p_kind: body.acao, p_input: input, p_workout: workoutId, p_daily_cap: AI_DAILY_CAP,
  });
  if (error || !id) {
    const code = Object.keys(KNOWN).find((k) => error?.message.includes(k));
    if (!code) console.error('Falha ao abrir pedido de IA:', error?.message);
    return code ? fail(code, KNOWN[code]) : fail('FAILED', 500);
  }

  try {
    const { result, model, inputTokens, outputTokens } = await run();
    const { error: saveError } = await admin
      .from('ai_requests')
      .update({ status: result ? 'pronto' : 'falhou', result: result as any, model, input_tokens: inputTokens, output_tokens: outputTokens })
      .eq('id', id);
    if (!result) throw new Error('A IA devolveu um treino que não passou na conferência');
    if (saveError) throw new Error(saveError.message);
    return NextResponse.json({ id });
  } catch (e) {
    console.error('Falha no pedido de IA:', e instanceof Error ? e.message : e);
    await admin.from('ai_requests').update({ status: 'falhou' }).eq('id', id);
    return fail('AI_FAILED', 502);
  }
}
