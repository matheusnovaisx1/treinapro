import { Download } from 'lucide-react';
import { AppUpdatesDialog } from '@/components/nav/app-updates-dialog';
import { LogoutButton } from '@/components/nav/logout-button';
import { SoundToggle } from '@/components/sound-toggle';
import { ThemeToggle } from '@/components/theme-toggle';

const row =
  'flex min-h-14 w-full items-center gap-3.5 px-4 text-left font-bold hover:bg-foreground/5 [&_svg]:h-10 [&_svg]:w-10 [&_svg]:rounded-[0.875rem] [&_svg]:bg-foreground/[0.07] [&_svg]:p-2.5';

/** Fim da tela Perfil: ajustes deste aparelho e a saída. */
export function AppSettings({ sound = false }: { sound?: boolean }) {
  return (
    <section aria-label="Aplicativo">
      <h2 className="mb-2 px-1 font-display text-lg font-bold">Aplicativo</h2>
      <div className="overflow-hidden rounded-3xl bg-card py-1">
        {/* Link comum, e não <Link>: o Android só oferece a instalação quando a página carrega inteira. */}
        <a href="/baixar" className={`${row} tp-browser-only`}>
          <Download /> Baixar o app
        </a>
        <AppUpdatesDialog className={row} />
        {sound && <SoundToggle className={row} />}
        <ThemeToggle className={row} />
        <LogoutButton className={row} />
      </div>
    </section>
  );
}
