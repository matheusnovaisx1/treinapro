export const dynamic = 'force-static';

// GET /api/versao: a versão que está no ar. O app aberto compara com a dele (app-update.tsx).
export function GET() {
  return new Response(process.env.NEXT_PUBLIC_APP_VERSION);
}
