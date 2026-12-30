// Identifica cada publicação, para o app aberto saber que saiu outra (app-update.tsx).
// Fica no ambiente porque o build lê este arquivo em mais de um processo.
process.env.APP_VERSION ||= process.env.VERCEL_DEPLOYMENT_ID || String(Date.now());

/** @type {import('next').NextConfig} */
const nextConfig = {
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
