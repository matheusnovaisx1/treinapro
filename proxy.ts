import { type NextRequest } from 'next/server';
import { updateSession } from '@/lib/supabase/middleware';

export async function proxy(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - api/versao (igual para todos, não depende do login)
     * - _next/static, _next/image, favicon.ico
     * - public assets (svg, png, jpg, jpeg, gif, webp)
     */
    '/((?!api/versao|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
