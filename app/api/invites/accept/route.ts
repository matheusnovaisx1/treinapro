import { after, NextResponse } from 'next/server';
import { newStudentNotice, notifyOnce } from '@/lib/notify';
import { z } from 'zod';
import { createAdminClient, createClient } from '@/lib/supabase/server';

const Body = z.object({
  token: z.string().min(1).max(200),
  userId: z.uuid(),
  fullName: z.string().trim().min(1).max(200),
  phone: z.string().trim().max(40).nullish(),
});

// Sem sessão, só vale a conta que acabou de ser criada e espera a confirmação do e-mail.
const SIGNUP_WINDOW_MS = 15 * 60_000;

// POST /api/invites/accept  { token, userId, fullName, phone }
// Chamado logo após o supabase.auth.signUp() do aluno no fluxo de convite.
// Usa o client admin (service role) porque o novo usuário ainda não tem
// permissão via RLS para se auto-vincular a um personal.
export async function POST(request: Request) {
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return NextResponse.json({ error: 'INVALID_PAYLOAD' }, { status: 400 });
  }

  const { token, userId, fullName, phone } = body.data;

  const admin = createAdminClient();

  // Verifica que userId é um usuário real do Auth e usa o e-mail do Auth como
  // fonte da verdade (evita vincular/spoofar e-mail arbitrário).
  const { data: authRes, error: authErr } = await admin.auth.admin.getUserById(userId);
  const email = authRes?.user?.email;
  if (authErr || !email) {
    return NextResponse.json({ error: 'INVALID_USER' }, { status: 400 });
  }

  // Quem chama precisa ser a própria pessoa. Com o e-mail por confirmar ainda não há sessão.
  const {
    data: { user: signedIn },
  } = await createClient().auth.getUser();
  const justSignedUp =
    !authRes.user.email_confirmed_at && Date.now() - Date.parse(authRes.user.created_at) < SIGNUP_WINDOW_MS;
  if (signedIn ? signedIn.id !== userId : !justSignedUp) {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const { data: invite, error: inviteError } = await admin.from('invites').select('*').eq('token', token).single();

  if (inviteError || !invite) {
    return NextResponse.json({ error: 'INVITE_NOT_FOUND' }, { status: 404 });
  }

  if (invite.status !== 'pending') {
    return NextResponse.json({ error: 'INVITE_ALREADY_USED' }, { status: 409 });
  }

  if (new Date(invite.expires_at) < new Date()) {
    await admin.from('invites').update({ status: 'expired' }).eq('id', invite.id);
    return NextResponse.json({ error: 'INVITE_EXPIRED' }, { status: 410 });
  }

  const { error: profileError } = await admin.from('profiles').insert({
    id: userId,
    role: 'aluno',
    full_name: fullName,
    email,
    phone: phone || null,
    personal_id: invite.personal_id,
    plan: 'free',
  });

  if (profileError) {
    console.error('Falha ao criar o perfil do convite:', profileError.message);
    return NextResponse.json({ error: 'LINK_FAILED' }, { status: 500 });
  }

  // O trigger enforce_student_plan_limit dispara aqui e barra o insert
  // se o personal estiver no plano gratuito com 1 aluno já cadastrado.
  const { data: student, error: studentError } = await admin
    .from('students')
    .insert({ personal_id: invite.personal_id, profile_id: userId })
    .select()
    .single();

  if (studentError) {
    // desfaz o profile criado para não deixar usuário órfão
    await admin.from('profiles').delete().eq('id', userId);

    if (studentError.message.includes('PLAN_LIMIT_REACHED')) {
      return NextResponse.json({ error: 'PLAN_LIMIT_REACHED' }, { status: 402 });
    }
    console.error('Falha ao vincular pelo convite:', studentError.message);
    return NextResponse.json({ error: 'LINK_FAILED' }, { status: 500 });
  }

  if (!invite.reusable) await admin.from('invites').update({ status: 'accepted' }).eq('id', invite.id);
  after(() => notifyOnce(admin, invite.personal_id, `aluno:${invite.id}:${userId}`, newStudentNotice(fullName)));

  return NextResponse.json({ student });
}
