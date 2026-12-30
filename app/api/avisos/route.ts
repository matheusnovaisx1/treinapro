import { after, NextResponse } from 'next/server';
import { feeConfirmedNotice, feeInformedNotice, messageNotice, newWorkoutNotice, notifyOnce, workoutDoneNotice } from '@/lib/notify';
import { cheerNotice } from '@/lib/cheers';
import { lessonNotice } from '@/lib/lessons';
import { isCrossOrigin } from '@/lib/same-origin';
import { createAdminClient, createClient } from '@/lib/supabase/server';
import { dayInBrasilia } from '@/lib/utils';

export const runtime = 'nodejs';

const RECENT_MS = 5 * 60_000;
const MESSAGE_WINDOW_MS = 10 * 60_000;
// Tempo para quem está com a conversa aberta marcar a mensagem como lida.
const READ_GRACE_MS = 4_000;
const MAX_IDS = 200;

// POST /api/avisos  { tipo: 'mensagem' | 'treino' | 'concluido' | 'aula' | 'pagamento' | 'torcida', ids }
// Avisa no celular do outro lado o que acabou de acontecer. O corpo só diz o que olhar:
// tudo é lido do banco com a sessão de quem pediu, e só vale o que é dele e recente.
export async function POST(request: Request) {
  if (isCrossOrigin(request)) return NextResponse.json({ error: 'CROSS_ORIGIN' }, { status: 403 });

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'UNAUTHENTICATED' }, { status: 401 });

  const { tipo, ids } = await request.json().catch(() => ({}));
  if (!Array.isArray(ids) || !ids.length || ids.length > MAX_IDS || !ids.every((id) => typeof id === 'string')) {
    return NextResponse.json({ error: 'INVALID_PAYLOAD' }, { status: 400 });
  }

  const { data: me } = await supabase.from('profiles').select('full_name, role, personal_id').eq('id', user.id).single();
  if (!me) return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  const admin = createAdminClient();
  const since = new Date(Date.now() - RECENT_MS).toISOString();

  if (tipo === 'mensagem') {
    // A RLS já garante que só existe mensagem entre aluno e o próprio personal.
    const { data: msg } = await supabase
      .from('messages')
      .select('id, receiver_id')
      .eq('id', ids[0])
      .eq('sender_id', user.id)
      .gte('created_at', since)
      .maybeSingle();
    if (msg) {
      let url = '/aluno/chat';
      if (me.role === 'aluno') {
        const { data: student } = await supabase.from('students').select('id').eq('profile_id', user.id).maybeSingle();
        url = student ? `/personal/alunos/${student.id}/chat` : '/personal/chat';
      }
      after(async () => {
        await new Promise((resolve) => setTimeout(resolve, READ_GRACE_MS));
        const { data: now } = await admin.from('messages').select('read_at').eq('id', msg.id).maybeSingle();
        if (!now || now.read_at) return;
        // Uma conversa animada vira um aviso só a cada 10 minutos.
        const slot = Math.floor(Date.now() / MESSAGE_WINDOW_MS);
        await notifyOnce(admin, msg.receiver_id, `msg:${user.id}:${msg.receiver_id}:${slot}`, messageNotice(me.full_name, url));
      });
    }
  } else if (tipo === 'treino') {
    const { data: workouts } = await supabase
      .from('workouts')
      .select('student_id, student:students!inner(profile_id)')
      .in('id', ids)
      .eq('personal_id', user.id)
      .eq('is_active', true)
      .gte('created_at', since);
    const day = dayInBrasilia(new Date());
    const targets = new Set(
      ((workouts ?? []) as unknown as { student: { profile_id: string } }[]).map((w) => w.student.profile_id).filter((id) => id !== user.id)
    );
    after(() =>
      Promise.all(Array.from(targets, (id) => notifyOnce(admin, id, `treino:${user.id}:${id}:${day}`, newWorkoutNotice(me.full_name))))
    );
  } else if (tipo === 'concluido') {
    const personalId = me.personal_id;
    const { data: log } = await supabase
      .from('workout_logs')
      .select('id, student_id')
      .eq('id', ids[0])
      .gte('completed_at', since)
      .maybeSingle();
    if (log && personalId) {
      after(async () => {
        const { data: prefs } = await admin.from('push_prefs').select('reminders').eq('profile_id', personalId).maybeSingle();
        if (prefs?.reminders === false) return;
        await notifyOnce(admin, personalId, `treinou:${log.id}`, workoutDoneNotice(me.full_name, log.student_id));
      });
    }
  } else if (tipo === 'pagamento') {
    // Ninguém lê fee_charges direto, então quem pode avisar é conferido aqui.
    const { data } = await admin
      .from('fee_charges')
      .select('personal_id, informed_at, paid_at, student:students(profile_id)')
      .eq('id', ids[0])
      .maybeSingle();
    const charge = data as unknown as {
      personal_id: string;
      informed_at: string | null;
      paid_at: string | null;
      student: { profile_id: string } | null;
    } | null;
    const recent = (at: string | null | undefined) => !!at && Date.parse(at) >= Date.parse(since);
    if (charge?.student) {
      const { personal_id, informed_at, paid_at, student } = charge;
      // O horário na chave deixa avisar de novo se o personal desfizer.
      if (user.id === student.profile_id && !paid_at && recent(informed_at)) {
        after(() => notifyOnce(admin, personal_id, `mens:avisou:${ids[0]}:${informed_at}`, feeInformedNotice(me.full_name)));
      } else if (user.id === personal_id && recent(paid_at)) {
        after(() => notifyOnce(admin, student.profile_id, `mens:pago:${ids[0]}`, feeConfirmedNotice(me.full_name)));
      }
    }
  } else if (tipo === 'aula') {
    // Basta uma das aulas: as outras mudadas na mesma ação têm o mesmo updated_at.
    const { data: lesson } = await supabase
      .from('lessons')
      .select('personal_id, student_id, updated_at')
      .eq('id', ids[0])
      .eq('updated_by', user.id)
      .gte('updated_at', since)
      .maybeSingle();
    if (lesson) {
      const { data: changed, count } = await supabase
        .from('lessons')
        .select('*', { count: 'exact' })
        .eq('student_id', lesson.student_id)
        .eq('updated_by', user.id)
        .eq('updated_at', lesson.updated_at)
        .order('starts_at')
        .limit(1);
      const from = me.role === 'personal' ? 'personal' : 'aluno';
      const payload = changed?.length ? lessonNotice(changed[0], count ?? 1, from, me.full_name) : null;
      const { data: student } = await admin.from('students').select('profile_id').eq('id', lesson.student_id).maybeSingle();
      const target = from === 'personal' ? student?.profile_id : lesson.personal_id;
      if (payload && target && target !== user.id) {
        after(() => notifyOnce(admin, target, `aula:${user.id}:${lesson.student_id}:${lesson.updated_at}`, payload));
      }
    }
  } else if (tipo === 'torcida') {
    after(async () => {
      // Quem avisar, e com que limite, é decidido no banco. A chave evita um segundo
      // aviso quando a pessoa tira a reação e reage de novo ao mesmo treino.
      const { data } = await admin.rpc('rank_claim_cheer_push', { p_actor: user.id, p_cheer: ids[0] });
      if (!data?.length) return;
      const [{ recipient_id, actor_name, day }] = data;
      await notifyOnce(admin, recipient_id, `torcida:${user.id}:${recipient_id}:${day}`, cheerNotice(actor_name, day));
    });
  } else {
    return NextResponse.json({ error: 'INVALID_PAYLOAD' }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
