'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LogoutButton } from '@/components/nav/logout-button';
import { useWho } from '@/components/nav/who';
import { SoundToggle } from '@/components/sound-toggle';
import { ThemeToggle } from '@/components/theme-toggle';
import { DumbbellMascot } from '@/components/ui/mascot';
import { areaOf, MORE_TAB, moreHref, NAV, type NavArea } from '@/lib/nav';
import { cn } from '@/lib/utils';

const sideItem =
  'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-muted-foreground transition-colors hover:bg-foreground/5 hover:text-foreground';

/** Menu do app: barra embaixo no celular e coluna à esquerda no computador. */
export function AppNav({
  brandName,
  brandLogoUrl,
  unread = 0,
}: {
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
  const count = (area: NavArea) => (area.paths.includes(who === 'personal' ? '/personal/chat' : '/aluno/chat') ? unread : 0);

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
        </nav>
        <div className="space-y-1 p-3">
          {who !== 'personal' && <SoundToggle className={sideItem} />}
          <ThemeToggle className={sideItem} />
          <LogoutButton className={sideItem} />
        </div>
      </aside>

      <nav
        aria-label="Principal"
        className="tp-dock fixed inset-x-0 bottom-0 z-40 bg-card/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-1px_0_0_hsl(var(--border))] backdrop-blur-lg lg:hidden"
      >
        <div className="mx-auto flex max-w-lg px-1.5">
          {main.map((area) => (
            <BarItem key={area.label} href={area.paths[0]} label={area.label} icon={area.icon} active={area === current} count={count(area)} />
          ))}
          <BarItem href={moreHref(who)} {...MORE_TAB} active={inMore} />
        </div>
      </nav>
    </>
  );
}

function BarItem({
  href,
  label,
  icon: Icon,
  active,
  count = 0,
}: {
  href: string;
  label: string;
  icon: NavArea['icon'];
  active: boolean;
  count?: number;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className={cn('flex flex-1 flex-col items-center gap-1 pb-2 pt-2 active:scale-95', active ? 'text-foreground' : 'text-muted-foreground')}
    >
      <span className={cn('relative flex h-8 w-14 items-center justify-center rounded-full transition-colors', active && 'bg-accent text-accent-foreground')}>
        <Icon className="h-[1.375rem] w-[1.375rem]" strokeWidth={active ? 2.4 : 2} />
        <span className="absolute right-1.5 top-0">
          <Count n={count} />
        </span>
      </span>
      <span className="text-[11px] font-bold leading-none">{label}</span>
    </Link>
  );
}

function Count({ n }: { n: number }) {
  if (!n) return null;
  return (
    <span className="flex h-[1.125rem] min-w-[1.125rem] items-center justify-center rounded-full bg-destructive px-1 text-[11px] font-bold leading-none text-destructive-foreground">
      {n > 99 ? '99+' : n}
      <span className="sr-only"> {n === 1 ? 'mensagem não lida' : 'mensagens não lidas'}</span>
    </span>
  );
}
