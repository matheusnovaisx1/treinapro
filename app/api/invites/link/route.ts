import { after, NextResponse } from 'next/server';
import { createAdminClient, createClient } from '@/lib/supabase/server';
import { getInviteViewer } from '@/lib/invite-viewer';
import { newStudentNotice, notifyOnce } from '@/lib/notify';
import { getPlanTier } from '@/lib/plans';

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

// POST /api/invites/link  { token, trocar?: true }
// Aceita o convite com uma conta que já existe. Os treinos e o histórico vão junto.
// Quem já tem outro personal só troca se confirmar (trocar). O usuário vem sempre da
// sessão, nunca do corpo.
export async function POST(request: Request) {
  const { token, trocar } = await request.json().catch(() => ({}));
  if (typeof token !== 'string' || !token) return fail('INVALID_PAYLOAD', 400);

  const admin = createAdminClient();
  const { data: invite } = await admin
    .from('invites')
    .select('id, personal_id, status, expires_at, reusable')
    .eq('token', token)
    .maybeSingle();
  if (!invite || invite.status !== 'pending' || new Date(invite.expires_at) < new Date()) return fail('INVITE_INVALID', 410);

  const supabase = createClient();
  const { user, profile, viewer } = await getInviteViewer(supabase, invite.personal_id);
  if (!user) return fail('UNAUTHENTICATED', 401);
  const notifyPersonal = () =>
    after(() => notifyOnce(admin, invite.personal_id, `aluno:${invite.id}:${user.id}`, newStudentNotice(profile?.full_name ?? user.user_metadata?.full_name)));

  if (viewer === 'outro-personal' && trocar === true) {
    const { error } = await supabase.rpc('switch_personal', { p_token: token });
    if (!error) {
      notifyPersonal();
      return NextResponse.json({ ok: true });
    }
    if (error.message.includes('PLAN_LIMIT_REACHED')) return fail('PLAN_LIMIT_REACHED', 402);
    if (error.message.includes('INVITE_INVALID')) return fail('INVITE_INVALID', 410);
    console.error('Falha ao trocar de personal:', error.message);
    return fail('LINK_FAILED', 500);
  }
  if (viewer !== 'livre') return fail('NOT_ALLOWED', 403);

  // Reserva o convite: de duas chamadas ao mesmo tempo, só uma passa daqui.
  // O link da turma serve para todos e não é reservado.
  if (!invite.reusable) {
    const { data: claimed } = await admin
      .from('invites')
      .update({ status: 'accepted' })
      .eq('id', invite.id)
      .eq('status', 'pending')
      .select('id')
      .maybeSingle();
    if (!claimed) return fail('INVITE_INVALID', 410);
  }

  // Cada passo feito guarda como se desfaz, para não sobrar vínculo pela metade.
  const undo: (() => PromiseLike<unknown>)[] = invite.reusable
    ? []
    : [() => admin.from('invites').update({ status: 'pending' }).eq('id', invite.id)];
  const check = (error: { message: string } | null) => {
    if (error) throw new Error(error.message);
  };

  try {
    if (!profile) {
      const meta = user.user_metadata as { full_name?: string; name?: string; avatar_url?: string };
      check(
        (
          await admin.from('profiles').insert({
            id: user.id,
            role: 'aluno',
            full_name: meta.full_name ?? meta.name ?? null,
            email: user.email!,
            avatar_url: meta.avatar_url ?? null,
            plan: 'free',
          })
        ).error
      );
      undo.push(() => admin.from('profiles').delete().eq('id', user.id));
    }

    const { data: own, error: ownError } = await admin
      .from('students')
      .select('id')
      .eq('profile_id', user.id)
      .eq('personal_id', user.id)
      .maybeSingle();
    check(ownError);

    if (own) {
      check((await admin.from('students').update({ personal_id: invite.personal_id }).eq('id', own.id)).error);
      undo.push(() => admin.from('students').update({ personal_id: user.id }).eq('id', own.id));

      // O limite do plano no banco só é conferido ao inserir, não ao trocar.
      const [{ data: owner, error: ownerError }, { count, error: countError }] = await Promise.all([
        admin.from('profiles').select('plan').eq('id', invite.personal_id).single(),
        admin.from('students').select('id', { count: 'exact', head: true }).eq('personal_id', invite.personal_id),
      ]);
      check(ownerError ?? countError);
      const { studentLimit } = getPlanTier(owner!.plan);
      if (studentLimit !== null && (count ?? 0) > studentLimit) throw new Error('PLAN_LIMIT_REACHED');

      undo.push(() =>
        admin.from('workouts').update({ personal_id: user.id }).eq('student_id', own.id).eq('personal_id', invite.personal_id)
      );
      check(
        (
          await admin
            .from('workouts')
            .update({ personal_id: invite.personal_id })
            .eq('student_id', own.id)
            .eq('personal_id', user.id)
        ).error
      );
    } else {
      const { data: created, error } = await admin
        .from('students')
        .insert({ personal_id: invite.personal_id, profile_id: user.id })
        .select('id')
        .single();
      check(error);
      undo.push(() => admin.from('students').delete().eq('id', created!.id));
    }

    // Por último, e só se a conta continuar livre (outro convite pode ter sido aceito agora).
    const { data: linked, error: linkError } = await admin
      .from('profiles')
      .update({ personal_id: invite.personal_id })
      .eq('id', user.id)
      .is('personal_id', null)
      .select('id')
      .maybeSingle();
    check(linkError);
    if (!linked) throw new Error('ALREADY_LINKED');
  } catch (err) {
    for (const step of undo.reverse()) await step();
    const message = err instanceof Error ? err.message : '';
    if (message.includes('PLAN_LIMIT_REACHED')) return fail('PLAN_LIMIT_REACHED', 402);
    console.error('Falha ao aceitar convite com conta existente:', message);
    return fail('LINK_FAILED', 500);
  }

  notifyPersonal();
  return NextResponse.json({ ok: true });
}
