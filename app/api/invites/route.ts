import { NextResponse } from 'next/server';
import { nanoid } from 'nanoid';
import { createClient } from '@/lib/supabase/server';
import { getPlanTier } from '@/lib/plans';

// POST /api/invites  { trocar?: true }
// Devolve o link da turma do personal autenticado, que serve para todos os alunos dele.
// Na primeira vez, cria; com `trocar`, invalida o atual e cria outro.
// Bloqueia se o plano atual já atingiu o limite de alunos, devolvendo um código que o
// frontend usa para abrir o modal de upgrade.
export async function POST(request: Request) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'UNAUTHENTICATED' }, { status: 401 });
  }

  const { data: profile } = await supabase.from('profiles').select('role, plan').eq('id', user.id).single();

  if (!profile || profile.role !== 'personal') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const tier = getPlanTier(profile.plan);

  if (tier.studentLimit !== null) {
    const { count } = await supabase.from('students').select('id', { count: 'exact', head: true }).eq('personal_id', user.id);

    if ((count ?? 0) >= tier.studentLimit) {
      return NextResponse.json({ error: 'PLAN_LIMIT_REACHED' }, { status: 402 });
    }
  }

  const body = await request.json().catch(() => ({}));
  const current = () =>
    supabase.from('invites').select('token').eq('personal_id', user.id).eq('reusable', true).eq('status', 'pending').maybeSingle();
  const reply = (token: string) => NextResponse.json({ inviteUrl: `${process.env.NEXT_PUBLIC_APP_URL}/convite/${token}` });

  if (body.trocar === true) {
    const { error } = await supabase
      .from('invites')
      .update({ status: 'expired' })
      .eq('personal_id', user.id)
      .eq('reusable', true)
      .eq('status', 'pending');
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  } else {
    const { data } = await current();
    if (data) return reply(data.token);
  }

  const token = nanoid(24);
  const { error } = await supabase
    .from('invites')
    .insert({ personal_id: user.id, token, reusable: true, expires_at: '2100-01-01T00:00:00Z' });
  if (!error) return reply(token);

  // Duas chamadas ao mesmo tempo: a outra já criou o link.
  const { data: raced } = await current();
  if (raced) return reply(raced.token);
  return NextResponse.json({ error: error.message }, { status: 500 });
}
