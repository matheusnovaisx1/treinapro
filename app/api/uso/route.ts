import { createAdminClient, createClient } from '@/lib/supabase/server';
import { isCrossOrigin } from '@/lib/same-origin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';

const BOTS = /bot|crawl|spider|headless|lighthouse|preview|vercel/i;

// POST /api/uso  { page?: 'inicio' | 'cadastro' }
// Marca que a conta entrou hoje ou, sem login, soma uma visita à página. Não guarda
// endereço, aparelho nem localização (ver migration 025).
export async function POST(request: Request) {
  const done = new Response(null, { status: 204 });
  // Os Previews da Vercel usam o banco de produção: não podem mexer nos números.
  if (process.env.VERCEL_ENV === 'preview') return done;
  if (isCrossOrigin(request)) return new Response(null, { status: 403 });

  const body = await request.json().catch(() => null);
  const page = body?.page === 'inicio' || body?.page === 'cadastro' ? body.page : null;
  const {
    data: { user },
  } = await createClient().auth.getUser();
  if (!user && (!page || BOTS.test(request.headers.get('user-agent') ?? ''))) return done;

  const { error } = await createAdminClient().rpc('usage_track', { p_profile_id: user?.id ?? null, p_page: page });
  if (error) {
    console.error('Falha ao contar o uso:', error.message);
    return new Response(null, { status: 500 });
  }
  return done;
}
