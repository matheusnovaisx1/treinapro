import type { ReactNode } from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Linha clicável com ícone, título e uma frase. */
export function LinkCard({
  href,
  icon,
  title,
  text,
  tone = 'accent',
}: {
  href: string;
  icon: ReactNode;
  title: string;
  text: string;
  tone?: 'accent' | 'gold';
}) {
  return (
    <Link href={href} className="tp-tap flex items-center gap-4 rounded-3xl border bg-card p-4 transition-colors hover:border-accent">
      <span
        className={cn(
          'flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl',
          tone === 'gold' ? 'bg-gold/15 text-gold' : 'bg-accent/15 text-accent'
        )}
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-display font-bold">{title}</span>
        <span className="block text-sm text-muted-foreground">{text}</span>
      </span>
      <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
    </Link>
  );
}
