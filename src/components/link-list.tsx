import type { ReactNode } from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

export type LinkListItem = {
  href: string;
  icon: ReactNode;
  title: string;
  text?: ReactNode;
  /** Pede atenção: o texto fica laranja. */
  alert?: boolean;
};

/** Vários atalhos em um card só, uma linha para cada. Com `title`, o nome do grupo fica em cima. */
export function LinkList({ label, title, items }: { label?: string; title?: string; items: LinkListItem[] }) {
  if (!items.length) return null;
  return (
    <section aria-label={title ?? label}>
      {title && <h2 className="mb-2 px-1 font-display text-lg font-bold">{title}</h2>}
      <ul className="overflow-hidden rounded-3xl bg-card">
        {items.map((item) => (
          <li key={item.href} className="group">
            <Link href={item.href} className="flex min-h-16 items-center gap-3.5 pl-4 transition-colors hover:bg-foreground/5 active:bg-foreground/5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[0.875rem] bg-foreground/[0.07] text-xl [&_svg]:h-5 [&_svg]:w-5">
                {item.icon}
              </span>
              <span className="flex min-w-0 flex-1 items-center gap-2 self-stretch border-b py-3 pr-4 group-last:border-0">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold leading-snug">{item.title}</span>
                  {item.text && <span className={cn('block text-sm', item.alert ? 'font-bold text-accent' : 'text-muted-foreground')}>{item.text}</span>}
                </span>
                <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground/60" aria-hidden />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
