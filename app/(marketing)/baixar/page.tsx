import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { InstallSteps } from '@/components/install/install-steps';
import { Button } from '@/components/ui/button';

export const metadata: Metadata = {
  title: 'Baixar o TreinaPro',
  description: 'Coloque o TreinaPro no seu celular em um minuto, sem loja de aplicativos. As atualizações chegam sozinhas.',
};

const facts = [
  {
    title: 'Atualiza sozinho',
    text: 'A versão nova chega quando você abre o app. No máximo, ele pede um toque em “Atualizar”.',
  },
  {
    title: 'É grátis para quem treina',
    text: 'Não pede cartão e quase não ocupa espaço no celular.',
  },
  {
    title: 'Ainda não está nas lojas',
    text: 'Por isso você baixa por esta página, e não pela App Store ou pela Play Store.',
  },
];

export default function BaixarPage() {
  return (
    <main className="min-h-screen bg-background">
      {/* O navegador do Android avisa que dá para instalar, às vezes antes do React carregar.
          Guardamos o aviso para o botão "Baixar agora" (install-steps.tsx). */}
      <script
        dangerouslySetInnerHTML={{
          __html: `addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.tpInstall=e;dispatchEvent(new Event('tp-install'));});`,
        }}
      />
      <header className="container flex h-20 items-center justify-between gap-3">
        <Link href="/" className="font-display text-xl font-extrabold tracking-tight">
          Treina<span className="text-accent">Pro</span>
        </Link>
        <Button variant="outline" asChild>
          <Link href="/login">Entrar</Link>
        </Button>
      </header>

      <div className="container max-w-2xl pb-20 pt-4">
        <div className="flex items-center gap-5">
          <Image src="/icon-192.png" alt="" width={80} height={80} priority className="h-20 w-20 shrink-0 rounded-[1.25rem] border" />
          <h1 className="font-display text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl">Baixe o TreinaPro</h1>
        </div>
        <p className="mb-8 mt-5 text-lg text-muted-foreground">
          O ícone fica junto dos outros apps e abre em tela cheia. Leva um minuto.
        </p>

        <InstallSteps />

        <ul className="mt-12 space-y-6 border-t pt-8">
          {facts.map(({ title, text }) => (
            <li key={title}>
              <h2 className="font-display text-lg font-bold">{title}</h2>
              <p className="mt-1 text-muted-foreground">{text}</p>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
