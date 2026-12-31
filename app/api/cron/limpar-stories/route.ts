import { NextResponse } from 'next/server';
import { STORY_BUCKET } from '@/lib/groups';
import { createAdminClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
// Sem isto o Next guarda a resposta do Supabase e repete o resultado antigo.
export const fetchCache = 'force-no-store';

// GET /api/cron/limpar-stories
// Todo dia às 5h de Brasília: apaga os stories de grupo vencidos e seus arquivos
// (rank_group_story_cleanup, migration 051). Protegido pelo CRON_SECRET.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
  }

  const admin = createAdminClient();
  const { data, error } = await admin.rpc('rank_group_story_cleanup', {});
  if (error) {
    console.error('Falha ao listar stories vencidos:', error);
    return NextResponse.json({ error: 'LIST_FAILED' }, { status: 500 });
  }
  for (let i = 0; i < data.length; i += 100) {
    const { error: removeError } = await admin.storage.from(STORY_BUCKET).remove(data.slice(i, i + 100));
    if (removeError) {
      console.error('Falha ao apagar arquivos de stories:', removeError);
      return NextResponse.json({ error: 'REMOVE_FAILED' }, { status: 500 });
    }
  }
  return NextResponse.json({ ok: true, removed: data.length });
}
