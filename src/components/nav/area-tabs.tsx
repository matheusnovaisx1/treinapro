'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useWho } from '@/components/nav/who';
import { isTabActive, tabsOf } from '@/lib/nav';
import { cn } from '@/lib/utils';

/** Título das telas que têm vizinhas: cada tela da área é um título, e o aberto fica aceso. */
export function AreaTabs({ text, children }: { text?: ReactNode; children?: ReactNode }) {
  const who = useWho();
  const pathname = usePathname();
  const active = useRef<HTMLAnchorElement>(null);

  // Em telas estreitas a faixa rola; o título aberto precisa aparecer inteiro.
  useEffect(() => {
    const el = active.current;
    const strip = el?.closest('nav');
    if (el && strip) strip.scrollLeft = el.offsetLeft - strip.clientWidth + el.offsetWidth + 24;
  }, [pathname]);

  return (
    <header>
      <div className="flex min-h-11 items-center gap-3">
        <nav
          aria-label="Telas desta área"
          className="relative -mx-1 flex min-w-0 flex-1 gap-[1.125rem] overflow-x-auto px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {tabsOf(who, pathname).map((tab) => {
            const on = isTabActive(tab, pathname);
            const Title = on ? 'h1' : 'span';
            return (
              <Link
                key={tab.href}
                href={tab.href}
                ref={on ? active : undefined}
                aria-current={on ? 'page' : undefined}
                className={cn('shrink-0 py-1.5 transition-colors', on ? 'text-foreground' : 'text-muted-foreground/70 hover:text-foreground')}
              >
                <Title className="tp-area-title">{tab.label}</Title>
              </Link>
            );
          })}
        </nav>
        {children && <div className="shrink-0">{children}</div>}
      </div>
      {text && <p className="mt-1 text-muted-foreground">{text}</p>}
    </header>
  );
}
