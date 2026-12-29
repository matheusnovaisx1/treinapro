import { NextResponse } from 'next/server';
import { createClient, createAdminClient } from '@/lib/supabase/server';
import { isCrossOrigin } from '@/lib/same-origin';
import { CONSENT_VERSIONS, type ConsentKind } from '@/lib/legal';

// POST   /api/consents  { kind }  registra o consentimento na versão atual
// DELETE /api/consents  { kind }  revoga (só dados de saúde; para os termos, exclui-se a conta)
async function authorize(request: Request) {
  if (isCrossOrigin(request)) return { error: NextResponse.json({ error: 'CROSS_ORIGIN' }, { status: 403 }) };

  const {
    data: { user },
  } = await createClient().auth.getUser();
  if (!user) return { error: NextResponse.json({ error: 'UNAUTHENTICATED' }, { status: 401 }) };

  const body = await request.json().catch(() => null);
  if (body?.kind !== 'termos' && body?.kind !== 'dados_saude') {
    return { error: NextResponse.json({ error: 'INVALID_KIND' }, { status: 400 }) };
  }
  return { userId: user.id, kind: body.kind as ConsentKind };
}

export async function POST(request: Request) {
  const auth = await authorize(request);
  if (auth.error) return auth.error;

  const { error } = await createAdminClient()
    .from('user_consents')
    .insert({ user_id: auth.userId, kind: auth.kind, version: CONSENT_VERSIONS[auth.kind] });

  // 23505: já existe um consentimento vigente (por exemplo, toque duplo no botão).
  if (error && error.code !== '23505') {
    console.error('Falha ao registrar consentimento:', error.message);
    return NextResponse.json({ error: 'SAVE_FAILED' }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const auth = await authorize(request);
  if (auth.error) return auth.error;
  if (auth.kind !== 'dados_saude') return NextResponse.json({ error: 'INVALID_KIND' }, { status: 400 });

  const { error } = await createAdminClient()
    .from('user_consents')
    .update({ revoked_at: new Date().toISOString() })
    .eq('user_id', auth.userId)
    .eq('kind', auth.kind)
    .is('revoked_at', null);

  if (error) {
    console.error('Falha ao revogar consentimento:', error.message);
    return NextResponse.json({ error: 'SAVE_FAILED' }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
