'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LogoutButton } from '@/components/nav/logout-button';
import { useMenuCounts } from './use-menu-counts';
import { useWho } from '@/components/nav/who';
import { SoundToggle } from '@/components/sound-toggle';
import { ThemeToggle } from '@/components/theme-toggle';
import { DumbbellMascot } from '@/components/ui/mascot';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { areaOf, moreHref, NAV } from '@/lib/nav';
import { cn, initials } from '@/lib/utils';

const sideItem =
  'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-muted-foreground transition-colors hover:bg-foreground/5 hover:text-foreground';

/** Menu do app: barra embaixo no celular e coluna à esquerda no computador. */
export function AppNav({
  userId,
  avatar,
  name,
  brandName,
  brandLogoUrl,
  unread = 0,
}: {
  userId: string;
  avatar: string | null;
  name: string | null;
  brandName?: string | null;
  brandLogoUrl?: string | null;
  /** Mensagens não lidas, mostradas na área do chat. */
  unread?: number;
}) {
  const who = useWho();
  const pathname = usePathname();
  const { main, more } = NAV[who];
  const current = areaOf(who, pathname);
  const inMore = pathname === moreHref(who) || (!!current && more.includes(current));
  const picture = (
    <Avatar className="h-7 w-7" aria-hidden>
      <AvatarImage src={avatar ?? undefined} alt="" className="object-cover" />
      <AvatarFallback className="bg-secondary text-xs font-bold text-foreground">{initials(name || 'Perfil')}</AvatarFallback>
    </Avatar>
  );
  const bar = useRef<HTMLElement>(null);
  useKeepInView(bar);
  const count = useMenuCounts(who, userId, pathname, unread);
  const profileCount = more.reduce((total, area) => total + count(area), 0);

  return (
    <>
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col overflow-y-auto border-r bg-background lg:flex">
        <div className="flex h-20 shrink-0 items-center gap-2.5 px-5">
          {brandLogoUrl ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img src={brandLogoUrl} alt="" className="h-9 w-9 rounded-xl object-cover" />
          ) : (
            <DumbbellMascot size={36} />
          )}
          <span className="truncate font-display text-lg font-bold">{brandName || 'TreinaPro'}</span>
        </div>
        <nav aria-label="Principal" className="flex-1 px-3">
          {[main, more].map((areas, i) => (
            <ul key={i} className={cn('space-y-1', i > 0 && 'mt-4 border-t pt-4')}>
              {areas.map((area) => (
                <li key={area.label}>
                  <Link
                    href={area.paths[0]}
                    aria-current={area === current ? 'page' : undefined}
                    className={cn(sideItem, area === current && 'bg-accent/15 text-accent hover:bg-accent/15 hover:text-accent')}
                  >
                    <area.icon className="h-5 w-5" />
                    <span className="flex-1">{area.label}</span>
                    <Count n={count(area)} />
                  </Link>
                </li>
              ))}
            </ul>
          ))}
          <Link href={moreHref(who)} className={cn(sideItem, 'mt-2', pathname === moreHref(who) && 'bg-accent/15 text-accent')}
            aria-current={pathname === moreHref(who) ? 'page' : undefined}>
            {picture} Perfil
          </Link>
        </nav>
        <div className="space-y-1 p-3">
          {who !== 'personal' && <SoundToggle className={sideItem} />}
          <ThemeToggle className={sideItem} />
          <LogoutButton className={sideItem} />
        </div>
      </aside>

      <nav
        ref={bar}
        aria-label="Principal"
        className="tp-dock fixed inset-x-0 bottom-[var(--tp-lift,0px)] z-40 bg-card pb-[env(safe-area-inset-bottom)] shadow-[0_-1px_0_0_hsl(var(--border))] lg:hidden"
      >
        <div className="mx-auto flex max-w-lg px-1.5">
          {main.map((area) => (
            <BarItem key={area.label} href={area.paths[0]} label={area.label} icon={<area.icon className="h-[1.375rem] w-[1.375rem]" strokeWidth={area === current ? 2.4 : 2} />} active={area === current} count={count(area)} />
          ))}
          <BarItem href={moreHref(who)} label="Perfil" icon={picture} active={inMore} count={profileCount} profile />
        </div>
      </nav>
    </>
  );
}

/**
 * O navegador que abre dentro de outros apps no iPhone às vezes põe o que é fixed abaixo
 * do fim da tela. Mede quanto sobrou para fora e sobe a barra. No app instalado não age:
 * lá a altura vem de html.tp-app, em globals.css.
 */
function useKeepInView(bar: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const root = document.documentElement;
    const view = window.visualViewport;
    if (!view || root.classList.contains('tp-app')) return;
    let lift = 0;
    const measure = () => {
      const box = bar.current?.getBoundingClientRect();
      const typing = document.activeElement?.matches('input, textarea, select, [contenteditable="true"]');
      // Com o teclado aberto ou a página ampliada, a diferença não é da barra.
      if (!box?.height || typing || Math.abs(view.scale - 1) > 0.01) return;
      const over = Math.round(box.bottom + lift - (Math.max(0, view.offsetTop) + view.height));
      const next = over > 1 && over < 150 ? over : 0;
      if (next === lift) return;
      lift = next;
      root.style.setProperty('--tp-lift', `${lift}px`);
    };
    measure();
    const later = setTimeout(measure, 600);
    view.addEventListener('resize', measure);
    window.addEventListener('pageshow', measure);
    return () => {
      clearTimeout(later);
      view.removeEventListener('resize', measure);
      window.removeEventListener('pageshow', measure);
      root.style.removeProperty('--tp-lift');
    };
  }, [bar]);
}

function BarItem({
  href,
  label,
  icon,
  active,
  count = 0,
  profile = false,
}: {
  href: string;
  label: string;
  icon: React.ReactNode;
  active: boolean;
  count?: number;
  profile?: boolean;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className={cn('flex flex-1 flex-col items-center gap-1 pb-2 pt-2 active:scale-95', active ? 'text-foreground' : 'text-muted-foreground')}
    >
      <span
        className={cn(
          'relative flex h-8 items-center justify-center rounded-full transition-colors',
          profile ? 'w-8' : 'w-14',
          active && (profile ? 'ring-2 ring-accent' : 'bg-accent text-accent-foreground')
        )}
      >
        {icon}
        <span aria-live="polite" aria-atomic="true" className={cn('pointer-events-none absolute -top-1', profile ? '-right-2' : 'right-0')}>
          <Count n={count} />
        </span>
      </span>
      {/* O nome embaixo do ícone fica por escolha de quem é responsável pelo app (30/12/2026). Não tirar sem perguntar. */}
      <span className="text-[11px] font-bold leading-none">{label}</span>
    </Link>
  );
}

function Count({ n }: { n: number }) {
  if (!n) return null;
  return (
    <span className="flex h-[1.125rem] min-w-[1.125rem] items-center justify-center rounded-full bg-destructive px-1 ring-2 ring-card text-[11px] font-bold leading-none text-destructive-foreground">
      {n > 99 ? '99+' : n}
      <span className="sr-only"> {n === 1 ? 'mensagem ou notificação nova' : 'mensagens ou notificações novas'}</span>
    </span>
  );
}
