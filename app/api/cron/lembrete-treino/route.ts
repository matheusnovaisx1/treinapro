import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { sendLessonReminders } from '@/lib/lesson-reminders';
import { getWebPush, type PushPayload } from '@/lib/push';
import { pickReminder } from '@/lib/reminders';
import { computeStreak } from '@/lib/streak';
import { dayInBrasilia } from '@/lib/utils';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PAGE = 1000;

// GET /api/cron/lembrete-treino
// Cron diário (9h em Brasília). Quem recebe e o que recebe está em pickReminder.
// Cada pessoa recebe no máximo um aviso por dia, somando os de amigo (push_claim_day),
// fora o de aula marcada (sendLessonReminders). Quem desligou os lembretes em Minha
// conta não recebe nada daqui.
// Protegido pelo CRON_SECRET. Retorna diagnóstico.
export async function GET(request: Request) {
  // Fail-closed: sem CRON_SECRET configurado, o endpoint fica indisponível
  // (evita exposição pública acidental do disparo de push).
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
  }
  // ?test=1 ignora a lógica inteligente e envia um push de teste a todos os
  // alunos inscritos (útil para verificar se as notificações estão funcionando).
  const isTest = new URL(request.url).searchParams.get('test') === '1';
  if (!process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || !process.env.VAPID_PRIVATE_KEY) {
    return NextResponse.json({ error: 'VAPID_MISSING' }, { status: 500 });
  }

  const admin = createAdminClient();
  const today = dayInBrasilia(new Date());

  // Inscrições de push.
  const { data: subs } = await admin.from('push_subscriptions').select('endpoint, p256dh, auth, user_id');
  if (!subs?.length) return NextResponse.json({ ok: true, totalSubs: 0, sent: 0 });

  // Perfis que são alunos, entre os inscritos, e seus student_id.
  const userIds = Array.from(new Set(subs.map((s) => s.user_id)));
  const lessonReminders = isTest ? 0 : await sendLessonReminders(admin, userIds);
  const { data: students } = await admin
    .from('students')
    .select('id, profile_id')
    .in('profile_id', userIds)
    .eq('status', 'active');
  const profileToStudent = new Map((students ?? []).map((s) => [s.profile_id, s.id]));

  // Aviso de desafio: para cada desafio ativo, quem está a 1-2 treinos do líder.
  // Map student_id → { name, gap } (menor gap, se estiver em vários desafios).
  const nudge = new Map<string, { name: string; gap: number }>();
  const { data: activeChallenges } = await admin
    .from('challenges')
    .select('id, name, start_date, end_date')
    .lte('start_date', today)
    .gte('end_date', today);

  for (const c of activeChallenges ?? []) {
    const { data: parts } = await admin
      .from('challenge_participants')
      .select('student_id')
      .eq('challenge_id', c.id);
    const partIds = (parts ?? []).map((p) => p.student_id);
    if (partIds.length < 2) continue;

    const { data: cLogs } = await admin
      .from('workout_logs')
      .select('student_id')
      .in('student_id', partIds)
      .gte('completed_at', `${c.start_date}T00:00:00Z`)
      .lte('completed_at', `${c.end_date}T23:59:59Z`);

    const score = new Map<string, number>(partIds.map((id) => [id, 0]));
    (cLogs ?? []).forEach((l) => score.set(l.student_id, (score.get(l.student_id) ?? 0) + 1));
    const leader = Math.max(...score.values());
    if (leader === 0) continue; // ninguém treinou ainda; sem "quase no topo"

    for (const [sid, sc] of score) {
      const gap = leader - sc;
      if (gap >= 1 && gap <= 2) {
        const prev = nudge.get(sid);
        if (!prev || gap < prev.gap) nudge.set(sid, { name: c.name, gap });
      }
    }
  }

  // Decide a mensagem por pessoa.
  const messages = new Map<string, PushPayload>();
  if (isTest) {
    for (const id of profileToStudent.keys()) {
      messages.set(id, {
        title: '🔔 Teste TreinaPro',
        body: 'Se você recebeu isso, suas notificações estão funcionando!',
        url: '/aluno/dashboard',
      });
    }
  } else {
    // O Supabase devolve até 1000 linhas por vez.
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await admin.rpc('push_reminder_targets').order('profile_id').range(from, from + PAGE - 1);
      if (error) {
        console.error('Falha ao buscar quem recebe lembrete:', error);
        return NextResponse.json({ error: 'TARGETS_FAILED' }, { status: 500 });
      }
      for (const { profile_id, days } of data) {
        const payload = pickReminder(computeStreak(days, today), nudge.get(profileToStudent.get(profile_id) ?? ''), today);
        if (payload) messages.set(profile_id, payload);
      }
      if (data.length < PAGE) break;
    }

    // Reserva o aviso do dia: se o cron rodar duas vezes, ninguém recebe repetido.
    const claimed = new Set<string>();
    const wanted = [...messages.keys()];
    for (let i = 0; i < wanted.length; i += PAGE) {
      const { data, error } = await admin.rpc('push_claim_day', { p_ids: wanted.slice(i, i + PAGE) });
      if (error) console.error('Falha ao reservar o aviso do dia:', error);
      data?.forEach((c) => claimed.add(c.profile_id));
    }
    for (const id of wanted) if (!claimed.has(id)) messages.delete(id);
    // Um registro por pessoa, mesmo com vários aparelhos.
    const recipients = [...messages.entries()];
    for (let i = 0; i < recipients.length; i += 25) {
      await Promise.all(recipients.slice(i, i + 25).map(async ([id, payload]) => {
        const { error } = await admin.rpc('menu_notify', {
          p_user: id, p_key: `lembrete:${today}`, p_path: payload.url ?? '/aluno/dashboard',
        });
        if (error) console.error('Falha no indicador de lembrete:', error.code);
      }));
    }
  }

  const webpush = getWebPush();
  let sent = 0;
  const stale: string[] = [];
  const failures: { status?: number; message?: string }[] = [];

  await Promise.all(
    subs.map(async (s) => {
      const payload = messages.get(s.user_id);
      if (!payload) return;

      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify(payload)
        );
        sent++;
      } catch (err: any) {
        if (err?.statusCode === 404 || err?.statusCode === 410) stale.push(s.endpoint);
        else failures.push({ status: err?.statusCode, message: String(err?.body ?? err?.message ?? err).slice(0, 160) });
      }
    })
  );

  if (stale.length) await admin.from('push_subscriptions').delete().in('endpoint', stale);

  return NextResponse.json({
    ok: true,
    totalSubs: subs.length,
    alunos: profileToStudent.size,
    lessonReminders,
    people: messages.size,
    sent,
    removed: stale.length,
    failed: failures.length,
    sampleError: failures[0] ?? null,
  });
}
