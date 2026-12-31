import { NextResponse } from 'next/server';
import { classInviteToken } from '@/lib/class-invite';
import { createClient } from '@/lib/supabase/server';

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

  const body = await request.json().catch(() => ({}));
  const { token, error } = await classInviteToken(supabase, user.id, profile.plan, body.trocar === true);
  if (token) return NextResponse.json({ inviteUrl: `${process.env.NEXT_PUBLIC_APP_URL}/convite/${token}` });
  return NextResponse.json({ error }, { status: error === 'PLAN_LIMIT_REACHED' ? 402 : 500 });
}
