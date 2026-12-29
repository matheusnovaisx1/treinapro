'use client';

import { useState } from 'react';
import { heatLevel, REGION_TILES, RANK_RULES, type RegionRow } from '@/lib/rank';
import { cn } from '@/lib/utils';

// Mapa de calor do DF em blocos. Tocar (ou passar o mouse) mostra os números.
export function RegionHeatMap({ regions, myRegionId }: { regions: RegionRow[]; myRegionId: number | null }) {
  const leader = regions.find((r) => r.place === 1);
  const [selectedId, setSelectedId] = useState<number | null>(myRegionId ?? leader?.region_id ?? null);
  const scores = regions.flatMap((r) => (r.score === null ? [] : [Number(r.score)]));
  const selected = regions.find((r) => r.region_id === selectedId);

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-7 gap-0.5" role="group" aria-label="Mapa de calor das regiões do Distrito Federal">
        {regions.map((r) => {
          const tile = REGION_TILES[r.region_id];
          if (!tile) return null;
          const level = heatLevel(r.score === null ? null : Number(r.score), scores);
          return (
            <button
              key={r.region_id}
              type="button"
              onClick={() => setSelectedId(r.region_id)}
              onMouseEnter={() => setSelectedId(r.region_id)}
              onFocus={() => setSelectedId(r.region_id)}
              aria-pressed={r.region_id === selectedId}
              aria-label={`${r.name}: ${r.score === null ? 'sem nota' : `${r.place}º lugar, nota ${Math.round(Number(r.score))}`}`}
              style={{
                gridRow: tile.row,
                gridColumn: tile.col,
                ...(level ? { background: `var(--heat-${level})`, color: `var(--heat-ink-${level})` } : {}),
              }}
              className={cn(
                'flex h-12 items-center justify-center rounded px-0.5 text-center text-[10px] font-semibold leading-tight',
                !level && 'bg-muted text-muted-foreground',
                r.region_id === selectedId && 'outline outline-2 outline-foreground'
              )}
            >
              {tile.short}
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-2 text-xs text-muted-foreground" aria-hidden>
        <span>Menor nota</span>
        <span className="flex gap-0.5">
          {[1, 2, 3, 4, 5].map((n) => (
            <span key={n} className="h-3 w-5 rounded-sm" style={{ background: `var(--heat-${n})` }} />
          ))}
        </span>
        <span>Maior nota</span>
        <span className="ml-auto flex items-center gap-1.5">
          <span className="h-3 w-5 rounded-sm bg-muted" /> Sem nota
        </span>
      </div>

      <div className="min-h-[3.75rem] rounded-lg border px-3 py-2 text-sm" aria-live="polite">
        {selected ? (
          <>
            <p className="font-semibold">
              {selected.name}
              {selected.region_id === myRegionId && <span className="ml-1 text-xs text-accent">(sua região)</span>}
            </p>
            <p className="text-muted-foreground">
              {selected.score === null
                ? `Aparece no mapa quando ${RANK_RULES.minRegionParticipants} pessoas pontuarem no mês.`
                : `${selected.place}º lugar · nota ${Math.round(Number(selected.score))} · ${selected.participants} participantes`}
            </p>
          </>
        ) : (
          <p className="text-muted-foreground">Toque em uma região para ver os números.</p>
        )}
      </div>
    </div>
  );
}
