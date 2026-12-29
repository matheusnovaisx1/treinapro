import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import type { Database } from '@/lib/supabase/database.types';

/**
 * Server-side Supabase client.
 * Use inside Server Components, Server Actions, and Route Handlers.
 */
export function createClient() {
  // `cookies()` é assíncrono desde o Next.js 15. A promise é criada aqui e
  // resolvida em getAll/setAll, então `createClient()` continua síncrono.
  const cookieStorePromise = cookies();

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        async getAll() {
          return (await cookieStorePromise).getAll();
        },
        async setAll(cookiesToSet) {
          try {
            const cookieStore = await cookieStorePromise;
            cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
          } catch {
            // Chamado de um Server Component — seguro ignorar; o proxy
            // cuida de renovar a sessão.
          }
        },
      },
    }
  );
}

/**
 * Admin client using the service role key. NEVER import this in a
 * Client Component or expose it to the browser. Only for trusted
 * server contexts: webhooks, invite token generation, admin scripts.
 */
export function createAdminClient() {
  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      cookies: {
        getAll() {
          return [];
        },
        setAll() {},
      },
    }
  );
}
