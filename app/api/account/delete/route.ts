import { NextResponse } from 'next/server';
import { createClient, createAdminClient } from '@/lib/supabase/server';
import { stripe } from '@/lib/stripe/client';
import { deleteAccount, DeleteAccountError } from '@/lib/account/delete-account';
import { isCrossOrigin } from '@/lib/same-origin';

// POST /api/account/delete
// Exclui a conta do usuário autenticado, personal ou aluno (LGPD): cancela a
// assinatura (se houver), remove os arquivos enviados e apaga o usuário do Auth,
// o que cascateia os demais dados. Alunos de um personal ficam com os dados deles. Ação irreversível.
export async function POST(request: Request) {
  if (isCrossOrigin(request)) {
    return NextResponse.json({ error: 'CROSS_ORIGIN' }, { status: 403 });
  }

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'UNAUTHENTICATED' }, { status: 401 });
  }

  try {
    await deleteAccount(createAdminClient(), stripe, user.id);
  } catch (err) {
    const step = err instanceof DeleteAccountError ? err.step : 'unknown';
    console.error(`Falha ao excluir conta (${step}):`, err);
    return NextResponse.json({ error: 'DELETE_FAILED', step }, { status: 500 });
  }

  // Encerra a sessão local do usuário que acabou de ser removido.
  await supabase.auth.signOut();

  return NextResponse.json({ ok: true });
}
