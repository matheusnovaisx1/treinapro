import Link from 'next/link';
import { ChevronRight, Download, History } from 'lucide-react';
import { LogoutButton } from '@/components/nav/logout-button';
import { SoundToggle } from '@/components/sound-toggle';
import { ThemeToggle } from '@/components/theme-toggle';

const row =
  'flex min-h-14 w-full items-center gap-3.5 px-4 text-left font-bold hover:bg-foreground/5 [&_svg]:h-10 [&_svg]:w-10 [&_svg]:rounded-[0.875rem] [&_svg]:bg-foreground/[0.07] [&_svg]:p-2.5';

/** Fim da tela Perfil: ajustes deste aparelho e a saída. */
export function AppSettings({ sound = false, updatesHref }: { sound?: boolean; updatesHref: string }) {
  return (
    <section aria-label="Aplicativo">
      <h2 className="mb-2 px-1 font-display text-lg font-bold">Aplicativo</h2>
      <div className="overflow-hidden rounded-3xl bg-card py-1">
        {/* Link comum, e não <Link>: o Android só oferece a instalação quando a página carrega inteira. */}
        <a href="/baixar" className={`${row} tp-browser-only`}>
          <Download /> Baixar o app
        </a>
        <Link href={updatesHref} className={row}>
          <History aria-hidden /> <span>Últimas atualizações</span>
          <ChevronRight aria-hidden className="ml-auto !h-5 !w-5 !shrink-0 !rounded-none !bg-transparent !p-0 text-muted-foreground" />
        </Link>
        {sound && <SoundToggle className={row} />}
        <ThemeToggle className={row} />
        <LogoutButton className={row} />
      </div>
    </section>
  );
}
