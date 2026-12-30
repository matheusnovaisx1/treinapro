import type { ReactNode } from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';

export type LinkListItem = { href: string; icon: ReactNode; title: string; text: string };

/** Vários atalhos em um card só, uma linha para cada. */
export function LinkList({ label, items }: { label: string; items: LinkListItem[] }) {
  return (
    <ul aria-label={label} className="divide-y rounded-3xl border bg-card px-4">
      {items.map((item) => (
        <li key={item.href}>
          <Link href={item.href} className="tp-tap flex min-h-16 items-center gap-3 py-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center text-2xl text-accent">{item.icon}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-display font-bold leading-tight">{item.title}</span>
              <span className="block text-sm text-muted-foreground">{item.text}</span>
            </span>
            <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
          </Link>
        </li>
      ))}
    </ul>
  );
}
