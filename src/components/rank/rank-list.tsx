'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { medal } from '@/lib/challenges';
import { cn } from '@/lib/utils';
import type { RankRow } from '@/lib/rank';

const PREVIEW = 10;

// Mostra os 10 primeiros e a própria pessoa; o resto abre sob demanda.
export function RankList({ rows, emptyText }: { rows: RankRow[]; emptyText: string }) {
  const [showAll, setShowAll] = useState(false);
  if (!rows.length) return <p className="py-6 text-center text-sm text-muted-foreground">{emptyText}</p>;
  const visible = showAll ? rows : rows.filter((r, i) => i < PREVIEW || r.is_me);
  return (
    <div className="space-y-3">
      <ol className="space-y-1.5">
        {visible.map((r, i) => (
          <li
            key={i}
            className={cn(
              'flex items-center gap-3 rounded-lg border px-3 py-2',
              r.is_me ? 'border-accent bg-accent/5' : 'border-border'
            )}
          >
            <span className="w-8 shrink-0 text-center text-sm font-bold">
              {medal(r.place) ?? <span className="text-muted-foreground">{r.place}º</span>}
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5 text-sm font-medium">
                <span className="truncate">{r.display_name}</span>
                {r.is_me && <span className="shrink-0 text-xs text-accent">(você)</span>}
                {r.in_prize && (
                  <span className="shrink-0 rounded-full bg-gold/15 px-2 py-0.5 text-[11px] font-semibold text-gold">🎁 Prêmio</span>
                )}
              </span>
              <span className="text-xs text-muted-foreground">
                {r.active_days} dia{r.active_days === 1 ? '' : 's'} · {r.minutes} min
              </span>
            </span>
            <span className="shrink-0 text-sm font-semibold tabular-nums">
              {r.points} <span className="font-normal text-muted-foreground">pts</span>
            </span>
          </li>
        ))}
      </ol>
      {visible.length < rows.length && (
        <Button variant="ghost" className="w-full" onClick={() => setShowAll(true)}>
          Ver mais posições
        </Button>
      )}
    </div>
  );
}
