import { NextResponse } from 'next/server';
import { notifyOnce, referralNotice } from '@/lib/notify';
import { createAdminClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
// Sem isto o Next guarda a resposta do Supabase e repete o resultado antigo.
export const fetchCache = 'force-no-store';

// GET /api/cron/indicacoes
// Todo dia às 10h de Brasília: entrega a medalha a quem trouxe um amigo que já treinou
// em 3 dias, e avisa no celular. A regra está em referral_settle (migration 048), que
// devolve cada indicação uma vez só. Protegido pelo CRON_SECRET.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
  }

  const admin = createAdminClient();
  const { data, error } = await admin.rpc('referral_settle', {});
  if (error) {
    console.error('Falha ao conferir indicações:', error);
    return NextResponse.json({ error: 'SETTLE_FAILED' }, { status: 500 });
  }

  const today = new Date().toISOString().slice(0, 10);
  let sent = 0;
  for (const r of data) {
    sent += await notifyOnce(admin, r.inviter_id, `indicacao:${r.inviter_id}:${today}`, referralNotice(r.friends, r.new_medal));
  }
  return NextResponse.json({ ok: true, people: data.length, sent });
}
