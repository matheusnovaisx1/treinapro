'use client';

import { useState } from 'react';
import { Podium } from '@/components/rank/podium';
import { Button } from '@/components/ui/button';
import { DumbbellMascot } from '@/components/ui/mascot';
import { cn } from '@/lib/utils';
import { formatPoints, type RankRow } from '@/lib/rank';

const PREVIEW = 10;

// Pódio com os três primeiros, lista até o 10º e a própria pessoa; o resto abre sob demanda.
export function RankList({ rows, emptyText }: { rows: RankRow[]; emptyText: string }) {
  const [showAll, setShowAll] = useState(false);
  if (!rows.length) {
    return (
      <div className="flex flex-col items-center gap-3 py-8 text-center">
        <DumbbellMascot size={84} />
        <p className="max-w-xs text-sm text-muted-foreground">{emptyText}</p>
      </div>
    );
  }
  const podium = rows.length >= 3 ? 3 : 0;
  const visible = rows.filter((r, i) => i >= podium && (showAll || i < PREVIEW || r.is_me));
  return (
    <div className="space-y-3">
      {!!podium && <Podium rows={rows} />}
      <ol className="space-y-1.5">
        {visible.map((r, i) => (
          <li
            key={i}
            className={cn(
              'flex items-center gap-3 rounded-md px-3 py-2.5',
              r.is_me ? 'bg-accent/15 ring-2 ring-accent' : 'bg-muted/60'
            )}
          >
            <span className="w-8 shrink-0 text-center font-display text-sm font-extrabold tabular-nums text-muted-foreground">
              {r.place}º
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5 text-sm font-bold">
                <span className="truncate">{r.display_name}</span>
                {r.is_me && <span className="shrink-0 text-xs font-semibold text-muted-foreground">você</span>}
                {r.in_prize && (
                  <span className="shrink-0 rounded-full bg-gold px-2 py-0.5 text-[11px] font-bold text-gold-foreground">
                    🎁 Prêmio
                  </span>
                )}
              </span>
              <span className="text-xs text-muted-foreground">
                {r.active_days} dia{r.active_days === 1 ? '' : 's'} · {formatPoints(r.minutes)} min
              </span>
            </span>
            <span className="shrink-0 font-display font-extrabold tabular-nums">
              {formatPoints(r.points)} <span className="text-xs font-normal text-muted-foreground">pts</span>
            </span>
          </li>
        ))}
      </ol>
      {!showAll && podium + visible.length < rows.length && (
        <Button variant="ghost" className="h-11 w-full" onClick={() => setShowAll(true)}>
          Ver mais posições
        </Button>
      )}
    </div>
  );
}
