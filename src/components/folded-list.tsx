import { Children, type ReactNode } from 'react';

const FIRST = 5;

/** Lista em um card, com os cinco primeiros à vista e o resto a um toque. */
export function FoldedList({ children, more }: { children: ReactNode; more: (total: number) => string }) {
  const items = Children.toArray(children);
  // Esconder um item só custa o mesmo espaço que mostrar.
  const first = items.length > FIRST + 1 ? FIRST : items.length;
  return (
    <div className="rounded-3xl bg-card px-5">
      <ul>{items.slice(0, first)}</ul>
      {items.length > first && (
        <details className="group border-t">
          <summary className="flex min-h-12 cursor-pointer list-none items-center text-sm font-bold text-accent group-open:hidden [&::-webkit-details-marker]:hidden">
            {more(items.length)}
          </summary>
          <ul>{items.slice(first)}</ul>
        </details>
      )}
    </div>
  );
}
