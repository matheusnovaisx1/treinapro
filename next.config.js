// Identifica cada publicação, para o app aberto saber que saiu outra (app-update.tsx).
// Fica no ambiente porque o build lê este arquivo em mais de um processo.
process.env.APP_VERSION ||= process.env.VERCEL_DEPLOYMENT_ID || String(Date.now());

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          // Nenhum outro site pode abrir o app dentro dele para enganar quem toca.
          { key: 'Content-Security-Policy', value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          // O endereço de um convite não vai junto para outros sites.
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ];
  },
  env: { NEXT_PUBLIC_APP_VERSION: process.env.APP_VERSION },
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'img.youtube.com' },
      { protocol: 'https', hostname: '*.supabase.co' },
    ],
  },
  experimental: {
    serverActions: {
      bodySizeLimit: '10mb',
    },
  },
};

module.exports = nextConfig;
