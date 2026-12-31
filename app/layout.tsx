import type { Metadata, Viewport } from 'next';
import { Nunito, Rubik } from 'next/font/google';
import { Providers } from '@/components/providers';
import { AppUpdate } from '@/components/app-update';
import { PwaRegister } from '@/components/pwa-register';
import { NavProgress } from '@/components/nav-progress';
import './globals.css';

// Nunito: fonte arredondada e acolhedora (aproxima o "cozy" do Duolingo),
// usada nos textos.
const nunito = Nunito({ subsets: ['latin'], display: 'swap', variable: '--font-nunito' });

// Rubik: títulos e números grandes. Cantos arredondados como os do mascote, com peso de placar.
const rubik = Rubik({ subsets: ['latin'], display: 'swap', variable: '--font-rubik' });

export const metadata: Metadata = {
  title: 'TreinaPro: treinos e rank do DF',
  description:
    'Treine, some pontos e coloque sua região no topo do rank do DF. Treinos prontos e grátis. Para personal: treinos e alunos em um só lugar.',
  // Prévia do link no WhatsApp e nas redes. Título e descrição vêm de cada página, e a imagem,
  // de app/opengraph-image.png. Página que declarar o próprio openGraph perde essa imagem.
  openGraph: { type: 'website', siteName: 'TreinaPro', locale: 'pt_BR' },
  twitter: { card: 'summary_large_image' },
  applicationName: 'TreinaPro',
  appleWebApp: { capable: true, statusBarStyle: 'black', title: 'TreinaPro' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  // Trava o zoom/pan (evita a WebView do app nativo abrir "deslocada" e ter
  // que arrastar de lado). Dá o comportamento app-like.
  maximumScale: 1,
  userScalable: false,
  themeColor: '#1d1b22',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${nunito.variable} ${rubik.variable}`}>
      <body>
        {/* Aplica o tema salvo antes da pintura, evitando "flash" do tema errado. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var d=document.documentElement,t=localStorage.getItem('tp_theme'),light=t==='light'||(t==='system'&&matchMedia('(prefers-color-scheme: light)').matches);if(light)d.classList.add('light');var m=document.querySelector('meta[name="theme-color"]');if(m)m.content=light?'#ffffff':'#1d1b22';}catch(e){}})();`,
          }}
        />
        {/* App instalado (ícone na tela do celular ou app nativo) não mostra a página de
            divulgação: abre na área da pessoa, que leva ao login se ela ainda não entrou.
            No navegador nada muda. A marca data-app também serve ao InstalledAppRedirect e ao CSS. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var c=window.Capacitor,d=document.documentElement;if(!(navigator.standalone===true||matchMedia('(display-mode: standalone), (display-mode: fullscreen), (display-mode: minimal-ui)').matches||(c&&c.isNativePlatform&&c.isNativePlatform())))return;d.dataset.app='1';if(location.pathname==='/'){d.style.background='hsl(var(--background))';document.body.style.display='none';location.replace('/aluno/dashboard');}}catch(e){}})();`,
          }}
        />
        {/* App no iPhone, da Tela de Início ou nativo: liga o layout de html.tp-app (globals.css).
            Só o da Tela de Início libera as medidas do relógio e da barra inferior: no nativo o
            iOS já desconta essas faixas (ios.contentInset em capacitor.config.ts), e liberar
            contaria duas vezes. O navegador não muda. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){var c=window.Capacitor,d=document.documentElement;if(c&&c.isNativePlatform&&c.isNativePlatform()&&c.getPlatform()==='ios'){d.classList.add('tp-app');var v=document.querySelector('meta[name="viewport"]');if(v&&!v.content.includes('viewport-fit=cover'))v.content+=', viewport-fit=cover';return;}if(navigator.standalone!==true)return;d.classList.add('tp-app');d.style.setProperty('--tp-screen',Math.max(screen.width,screen.height)+'px');var m=document.createElement('meta');m.name='viewport';m.content='width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover';document.head.appendChild(m);})();`,
          }}
        />
        <NavProgress />
        <Providers>{children}</Providers>
        <PwaRegister />
        <AppUpdate />
      </body>
    </html>
  );
}
