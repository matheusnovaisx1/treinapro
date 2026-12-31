import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

/** Topo de toda tela interna: voltar, título, uma frase e, à direita, a ação principal. */
export function PageHeader({
  title,
  text,
  back,
  children,
}: {
  title: ReactNode;
  text?: ReactNode;
  /** Tela de onde esta saiu. */
  back?: { href: string; label: string };
  children?: ReactNode;
}) {
  return (
    <header>
      <div className="flex min-h-11 items-center gap-3">
        {back && (
          <Link
            href={back.href}
            aria-label={`Voltar para ${back.label}`}
            className="tp-tap -ml-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-card hover:bg-secondary"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
        )}
        <h1 className="min-w-0 flex-1 break-words font-display text-2xl font-bold">{title}</h1>
        {children && <div className="shrink-0">{children}</div>}
      </div>
      {text && <p className="mt-1.5 text-muted-foreground">{text}</p>}
    </header>
  );
}
