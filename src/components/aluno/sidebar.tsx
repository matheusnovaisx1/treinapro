'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Download, LogOut, Menu, X } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { MAIN_NAV, MORE_NAV, visibleTo } from '@/lib/aluno-nav';
import { cn } from '@/lib/utils';
import { ThemeToggle } from '@/components/theme-toggle';
import { SoundToggle } from '@/components/sound-toggle';
import { DumbbellMascot } from '@/components/ui/mascot';

const sideItem =
  'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-white/70 transition-colors hover:bg-white/10 hover:text-white';
const sheetItem = 'flex w-full items-center gap-3 rounded-xl px-3 py-3.5 text-base font-semibold hover:bg-muted';

export function AlunoSidebar({
  brandLogoUrl,
  brandName,
  solo = false,
}: {
  brandLogoUrl?: string | null;
  brandName?: string | null;
  solo?: boolean;
}) {
  const main = visibleTo(MAIN_NAV, solo);
  const more = visibleTo(MORE_NAV, solo);
  const pathname = usePathname();
  const router = useRouter();
  const supabase = createClient();
  const [moreOpen, setMoreOpen] = useState(false);
  const isActive = (href: string) => pathname.startsWith(href);
  const moreActive = more.some((l) => isActive(l.href));

  async function handleLogout() {
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  }

  return (
    <>
      {/* Computador */}
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r bg-primary text-primary-foreground sm:flex">
        <div className="flex h-16 items-center gap-2 px-5">
          {brandLogoUrl ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img src={brandLogoUrl} alt="" className="h-8 w-8 rounded-md object-cover" />
          ) : (
            <DumbbellMascot size={34} />
          )}
          <span className="truncate font-display font-bold">{brandName || 'TreinaPro'}</span>
        </div>
        <nav className="flex-1 space-y-1 px-3 py-4">
          {[...main, ...more].map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              aria-current={isActive(href) ? 'page' : undefined}
              className={cn(sideItem, isActive(href) && 'bg-accent text-accent-foreground hover:bg-accent hover:text-accent-foreground')}
            >
              <Icon className="h-5 w-5" />
              {label}
            </Link>
          ))}
        </nav>
        <div className="space-y-1 border-t border-white/10 p-3">
          <SoundToggle className={sideItem} />
          <ThemeToggle className={sideItem} />
          <button onClick={handleLogout} className={sideItem}>
            <LogOut className="h-4 w-4" /> Sair
          </button>
        </div>
      </aside>

      {/* Celular: "Mais" abre por cima da barra */}
      {moreOpen && (
        <div className="tp-dock fixed inset-0 z-40 sm:hidden">
          <button aria-label="Fechar menu" className="absolute inset-0 bg-black/60" onClick={() => setMoreOpen(false)} />
          <div
            role="dialog"
            aria-label="Mais opções"
            className="absolute inset-x-0 bottom-0 max-h-[92%] overflow-y-auto rounded-t-3xl border-t bg-card p-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] duration-200 animate-in slide-in-from-bottom-8"
          >
            {more.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                onClick={() => setMoreOpen(false)}
                aria-current={isActive(href) ? 'page' : undefined}
                className={cn(sheetItem, isActive(href) && 'text-accent')}
              >
                <Icon className="h-5 w-5" /> {label}
              </Link>
            ))}
            {/* Link comum, e não <Link>: o Android só oferece a instalação quando a página carrega inteira. */}
            <a href="/baixar" className={cn(sheetItem, 'tp-browser-only')}>
              <Download className="h-5 w-5" /> Baixar o app
            </a>
            <div className="my-2 border-t" />
            <SoundToggle className={sheetItem} />
            <ThemeToggle className={sheetItem} />
            <button onClick={handleLogout} className={sheetItem}>
              <LogOut className="h-4 w-4" /> Sair
            </button>
          </div>
        </div>
      )}

      <nav
        aria-label="Principal"
        className="tp-dock fixed inset-x-0 bottom-0 z-40 border-t bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg sm:hidden"
      >
        <div className="flex px-1">
          {main.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              onClick={() => setMoreOpen(false)}
              aria-current={isActive(href) ? 'page' : undefined}
              className="flex flex-1 active:scale-95"
            >
              <NavTab icon={<Icon className="h-6 w-6" />} label={label} active={isActive(href) && !moreOpen} />
            </Link>
          ))}
          <button
            type="button"
            aria-expanded={moreOpen}
            onClick={() => setMoreOpen((v) => !v)}
            className="flex flex-1 active:scale-95"
          >
            <NavTab
              icon={moreOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
              label="Mais"
              active={moreOpen || moreActive}
            />
          </button>
        </div>
      </nav>
    </>
  );
}

function NavTab({ icon, label, active }: { icon: React.ReactNode; label: string; active: boolean }) {
  return (
    <span className={cn('flex flex-1 flex-col items-center gap-0.5 pb-2 pt-2.5', active ? 'text-accent' : 'text-muted-foreground')}>
      {icon}
      <span className="text-[11px] font-bold">{label}</span>
    </span>
  );
}
