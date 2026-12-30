'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { CheckCircle2, Copy, Download, Ellipsis, EllipsisVertical, Menu, Send, Share, SquarePlus } from 'lucide-react';
import { toast } from 'sonner';
import { shareLink } from '@/components/rank/share-link';
import { Button } from '@/components/ui/button';
import { installGuide, type InstallGuide } from '@/lib/install';
import { cn } from '@/lib/utils';

type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };
type InstallWindow = Window & { tpInstall?: InstallPrompt | null; Capacitor?: { isNativePlatform?: () => boolean } };
type Step = { icon?: ReactNode; text: ReactNode };

const share: Step = {
  icon: <Share />,
  text: (
    <>
      Toque em <b>Compartilhar</b>, o quadrado com a seta para cima.
    </>
  ),
};
const addOnIphone: Step[] = [
  {
    icon: <SquarePlus />,
    text: (
      <>
        Role a lista e toque em <b>Adicionar à Tela de Início</b>. Se não achar, toque antes em <b>Ver mais</b>.
      </>
    ),
  },
  {
    text: (
      <>
        Deixe <b>Abrir como app web</b> ligado, se aparecer, e toque em <b>Adicionar</b>.
      </>
    ),
  },
];

const STEPS: Record<InstallGuide, Step[]> = {
  'safari-27': [
    { icon: <Menu />, text: 'Toque nas três linhas, à esquerda do endereço do site.' },
    share,
    ...addOnIphone,
  ],
  'safari-26': [
    { icon: <Ellipsis />, text: 'Toque nos três pontos, à direita do endereço do site.' },
    share,
    ...addOnIphone,
  ],
  safari: [share, ...addOnIphone],
  'ios-outro': [
    { text: 'Copie o link no botão abaixo.' },
    {
      text: (
        <>
          Abra o <b>Safari</b> e cole o link no endereço.
        </>
      ),
    },
    { text: 'O passo a passo do seu iPhone aparece lá.' },
  ],
  chrome: [
    { icon: <EllipsisVertical />, text: 'Toque nos três pontos, ao lado do endereço do site.' },
    {
      icon: <Download />,
      text: (
        <>
          Toque em <b>Instalar</b> ou em <b>Adicionar à tela inicial</b>.
        </>
      ),
    },
    {
      text: (
        <>
          Se ele perguntar, escolha <b>Instalar</b> e confirme.
        </>
      ),
    },
  ],
  samsung: [
    { icon: <Menu />, text: 'Toque no menu, no canto de baixo à direita.' },
    {
      icon: <SquarePlus />,
      text: (
        <>
          Toque em <b>Adicionar página a</b> e em <b>Tela inicial</b>.
        </>
      ),
    },
    { text: 'Confirme, e o ícone aparece junto dos outros apps.' },
  ],
  'android-outro': [
    {
      text: (
        <>
          Toque em <b>Abrir no Chrome</b>. Se nada acontecer, copie o link e cole no Chrome.
        </>
      ),
    },
    { text: 'O botão de baixar ou o passo a passo aparece lá.' },
  ],
  computador: [
    { text: 'Mande o link desta página para o seu celular.' },
    { text: 'Abra por lá: o passo a passo certo para o aparelho aparece sozinho.' },
  ],
};

const DEVICES = [
  { label: 'iPhone', is: (g: InstallGuide) => g.startsWith('safari') || g === 'ios-outro', fallback: 'safari-27' },
  { label: 'Android', is: (g: InstallGuide) => ['chrome', 'samsung', 'android-outro'].includes(g), fallback: 'chrome' },
] as const;

async function copyLink() {
  try {
    await navigator.clipboard.writeText(`${window.location.origin}/baixar`);
    toast.success('Link copiado');
  } catch {
    toast.error('Não foi possível copiar. Copie o endereço no alto da tela.');
  }
}

export function InstallSteps() {
  const [detected, setDetected] = useState<InstallGuide | null>(null);
  const [guide, setGuide] = useState<InstallGuide | null>(null);
  const [canPrompt, setCanPrompt] = useState(false);
  const [state, setState] = useState<'site' | 'app' | 'installed'>('site');

  useEffect(() => {
    const w = window as InstallWindow;
    const inApp =
      matchMedia('(display-mode: standalone)').matches ||
      (navigator as { standalone?: boolean }).standalone === true ||
      !!w.Capacitor?.isNativePlatform?.();
    if (inApp) setState('app');
    const found = installGuide(navigator.userAgent, navigator.maxTouchPoints);
    setDetected(found);
    setGuide(found);

    // O aviso do navegador pode chegar antes do React: o script da página guarda em tpInstall.
    const ready = () => setCanPrompt(!!w.tpInstall);
    const installed = () => setState('installed');
    ready();
    window.addEventListener('tp-install', ready);
    window.addEventListener('appinstalled', installed);
    return () => {
      window.removeEventListener('tp-install', ready);
      window.removeEventListener('appinstalled', installed);
    };
  }, []);

  async function install() {
    const w = window as InstallWindow;
    const event = w.tpInstall;
    if (!event) return;
    // Cada aviso só vale uma vez.
    w.tpInstall = null;
    setCanPrompt(false);
    await event.prompt();
    if ((await event.userChoice).outcome === 'accepted') setState('installed');
  }

  if (!guide) return <div className="min-h-80" />;

  if (state !== 'site') {
    return (
      <div className="rounded-3xl border bg-card p-6">
        <CheckCircle2 className="h-9 w-9 text-success" aria-hidden />
        <h2 className="mt-3 font-display text-xl font-bold">
          {state === 'app' ? 'Você já está no app' : 'Pronto, o TreinaPro está no seu aparelho'}
        </h2>
        <p className="mt-1 text-muted-foreground">
          {state === 'app'
            ? 'Não precisa baixar de novo. Aproveite e mande o link para quem treina com você.'
            : 'Procure o ícone junto dos outros apps e abra por ele. Em alguns celulares ele leva um minuto para aparecer.'}
        </p>
        <div className="mt-5 flex flex-col gap-3 sm:flex-row">
          {state === 'app' && (
            <Button size="lg" variant="accent" asChild>
              <Link href="/aluno/dashboard">Voltar para o app</Link>
            </Button>
          )}
          <ShareButton />
        </div>
      </div>
    );
  }

  const elsewhere = guide === 'ios-outro' || guide === 'android-outro' || guide === 'computador';
  const showPrompt = canPrompt && guide === detected;

  return (
    <div>
      <div className="flex gap-2" role="group" aria-label="Seu aparelho">
        {DEVICES.map(({ label, is, fallback }) => (
          <button
            key={label}
            type="button"
            aria-pressed={is(guide)}
            onClick={() => setGuide(detected && is(detected) ? detected : fallback)}
            className={cn(
              'h-11 rounded-full border-2 px-5 font-display font-bold transition-colors',
              is(guide) ? 'border-accent bg-accent/15 text-accent' : 'border-input text-muted-foreground hover:text-foreground'
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {showPrompt && (
        <div className="mt-6">
          <Button size="lg" variant="accent" className="h-14 w-full text-lg sm:w-auto" onClick={install}>
            <Download className="!size-5" /> {guide === 'computador' ? 'Baixar neste computador' : 'Baixar agora'}
          </Button>
          <p className="mt-5 text-sm text-muted-foreground">{guide === 'computador' ? 'Para ter no celular:' : 'Se o botão não funcionar, faça assim:'}</p>
        </div>
      )}

      {guide === 'ios-outro' && <p className="mt-6 font-semibold">No iPhone, o app é baixado pelo Safari.</p>}
      {guide === 'android-outro' && <p className="mt-6 font-semibold">No Android, o app é baixado pelo Chrome.</p>}

      <ol className="mt-6 space-y-3">
        {STEPS[guide].map((step, i) => (
          <li key={i} className="flex items-center gap-4 rounded-3xl border bg-card p-4">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent font-display font-extrabold text-accent-foreground">
              {i + 1}
            </span>
            <span className="min-w-0 flex-1">{step.text}</span>
            {step.icon && (
              <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-muted [&_svg]:h-6 [&_svg]:w-6">
                {step.icon}
              </span>
            )}
          </li>
        ))}
      </ol>

      {(guide === 'safari-27' || guide === 'safari-26') && (
        <p className="mt-4 text-sm text-muted-foreground">
          Já vê o quadrado com a seta na barra do Safari? Toque nele e pule para o passo 3.
        </p>
      )}
      {guide.startsWith('safari') && (
        <p className="mt-2 text-sm text-muted-foreground">
          Depois abra pelo ícone e entre na sua conta. O iPhone pede o login de novo mesmo para quem já entrou pelo Safari.
        </p>
      )}

      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        {guide === 'android-outro' && detected === guide && (
          <Button size="lg" variant="accent" asChild>
            <a href={`intent://${window.location.host}/baixar#Intent;scheme=${window.location.protocol.slice(0, -1)};package=com.android.chrome;end`}>
              Abrir no Chrome
            </a>
          </Button>
        )}
        {elsewhere && (
          <Button size="lg" variant={guide === 'android-outro' ? 'outline' : 'accent'} onClick={copyLink}>
            <Copy /> Copiar o link
          </Button>
        )}
        {!elsewhere && <ShareButton />}
      </div>
    </div>
  );
}

function ShareButton() {
  return (
    <Button size="lg" variant="outline" onClick={() => shareLink('Baixe o TreinaPro no celular:', '/baixar')}>
      <Send /> Mandar para alguém
    </Button>
  );
}
