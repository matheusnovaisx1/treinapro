import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { season } from '@/lib/rank';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
// Sem isto o Next guarda a resposta do Supabase e repete o resultado antigo.
export const fetchCache = 'force-no-store';

// GET /api/cron/fechar-rank
// Todo dia 3 às 4h de Brasília: grava as medalhas do mês que terminou. Os dois dias
// de folga deixam entrar os treinos de quem só abriu o app depois da virada.
// Rodar de novo não duplica medalhas. Protegido pelo CRON_SECRET.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
  }

  const closed = season(-1);
  const { data, error } = await createAdminClient().rpc('rank_close_season', { p_season: closed });
  if (error) {
    console.error('Falha ao fechar o rank:', error);
    return NextResponse.json({ error: 'CLOSE_FAILED' }, { status: 500 });
  }
  return NextResponse.json({ ok: true, season: closed, medals: data });
}
