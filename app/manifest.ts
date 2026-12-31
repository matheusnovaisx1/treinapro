import type { MetadataRoute } from 'next';

// Web App Manifest — torna o TreinaPro instalável na tela inicial (PWA).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'TreinaPro',
    short_name: 'TreinaPro',
    description: 'Treinos, avaliações e evolução com seu personal trainer.',
    // Rota que se auto-corrige: sem login vai para /login; se for personal,
    // o layout redireciona para o painel dele.
    start_url: '/aluno/dashboard',
    // Sem isto o app instalado vale só para /aluno/, a pasta do start_url: o personal e o
    // login ficam de fora, e o iPhone abre essas telas com as barras do navegador.
    scope: '/',
    // Igual ao padrão (o start_url), para não virar outro app se o start_url mudar um dia.
    id: '/aluno/dashboard',
    display: 'standalone',
    background_color: '#0d0e12',
    theme_color: '#1d1b22',
    orientation: 'portrait',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
