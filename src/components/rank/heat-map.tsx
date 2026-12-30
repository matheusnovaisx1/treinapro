'use client';

import { useState } from 'react';
import { ZoomIn, ZoomOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DF_MAP } from '@/lib/df-map';
import { formatPoints, heatLevel, RANK_RULES, type RegionRow } from '@/lib/rank';

const WHOLE = '0 6 1000 594';
// Miolo urbano, onde as regiões são pequenas demais para tocar no mapa inteiro.
const CENTER = '170 195 340 285';

export function RegionHeatMap({
  regions,
  warmIds,
  myRegionId,
}: {
  regions: RegionRow[];
  warmIds: number[]; // regiões com alguém inscrito, mas ainda sem nota
  myRegionId: number | null;
}) {
  const leader = regions.find((r) => r.place === 1);
  const [selectedId, setSelectedId] = useState<number | null>(myRegionId ?? leader?.region_id ?? null);
  const [zoomed, setZoomed] = useState(false);
  const scores = regions.flatMap((r) => (r.score === null ? [] : [Number(r.score)]));
  const selected = regions.find((r) => r.region_id === selectedId);
  const selectedShape = selected && DF_MAP[selected.region_id];
  const leaderShape = leader && DF_MAP[leader.region_id];
  const runnersUp = regions.filter((r) => r.place === 2 || r.place === 3);
  const isWarm = (r: RegionRow) => r.score === null && warmIds.includes(r.region_id);

  return (
    <div className="space-y-3">
      <svg
        viewBox={zoomed ? CENTER : WHOLE}
        className="w-full rounded-md"
        role="group"
        aria-label="Mapa de calor das regiões do Distrito Federal"
      >
        {regions.map((r) => {
          const shape = DF_MAP[r.region_id];
          if (!shape) return null;
          const level = heatLevel(r.score === null ? null : Number(r.score), scores);
          return (
            <path
              key={r.region_id}
              d={shape.d}
              role="button"
              tabIndex={0}
              aria-pressed={r.region_id === selectedId}
              aria-label={`${r.name}: ${r.score === null ? (isWarm(r) ? 'aquecendo' : 'fria') : `${r.place}º lugar, nota ${Math.round(Number(r.score))}`}`}
              onClick={() => setSelectedId(r.region_id)}
              onKeyDown={(e) => {
                if (e.key !== 'Enter' && e.key !== ' ') return;
                e.preventDefault();
                setSelectedId(r.region_id);
              }}
              vectorEffect="non-scaling-stroke"
              strokeWidth={1.5}
              strokeLinejoin="round"
              // Variação só de desenho entre as frias, para o mapa não virar um borrão.
              style={{
                fill: `var(--heat-${level ?? (isWarm(r) ? 'warm' : 'cold')})`,
                fillOpacity: level || isWarm(r) ? 1 : 0.65 + (r.region_id % 4) * 0.1,
              }}
              className="cursor-pointer stroke-card outline-none transition-opacity hover:opacity-80 focus-visible:opacity-70"
            />
          );
        })}
        {leaderShape && (
          <path
            d={leaderShape.d}
            vectorEffect="non-scaling-stroke"
            strokeWidth={5}
            strokeLinejoin="round"
            className="pointer-events-none animate-pulse fill-none stroke-gold motion-reduce:animate-none"
          />
        )}
        {/* Contorno por cima de tudo: dentro da lista, as vizinhas o cobririam. */}
        {selectedShape && (
          <path
            d={selectedShape.d}
            vectorEffect="non-scaling-stroke"
            strokeWidth={3}
            strokeLinejoin="round"
            className="pointer-events-none fill-none stroke-foreground"
          />
        )}
        {leaderShape && (
          <text
            x={leaderShape.x}
            y={leaderShape.y}
            fontSize={zoomed ? 20 : 46}
            textAnchor="middle"
            dominantBaseline="central"
            className="pointer-events-none"
            aria-hidden
          >
            🔥
          </text>
        )}
        {runnersUp.map((r) => {
          const shape = DF_MAP[r.region_id];
          return (
            <g key={r.region_id} transform={`translate(${shape.x} ${shape.y})`} className="pointer-events-none" aria-hidden>
              <circle r={zoomed ? 10 : 20} className="fill-card" />
              <text
                fontSize={zoomed ? 12 : 24}
                textAnchor="middle"
                dominantBaseline="central"
                className="fill-foreground font-display font-extrabold"
              >
                {r.place}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground" aria-hidden>
          {[
            ['cold', 'Fria'],
            ['warm', 'Aquecendo'],
          ].map(([key, label]) => (
            <span key={key} className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: `var(--heat-${key})` }} />
              {label}
            </span>
          ))}
          <span className="flex items-center gap-1.5">
            Morna
            <span className="flex overflow-hidden rounded-full">
              {[1, 2, 3, 4, 5].map((n) => (
                <span key={n} className="h-2.5 w-4" style={{ background: `var(--heat-${n})` }} />
              ))}
            </span>
            Pegando fogo
          </span>
        </div>
        <Button type="button" size="sm" variant="secondary" className="h-9" onClick={() => setZoomed(!zoomed)}>
          {zoomed ? <ZoomOut /> : <ZoomIn />}
          {zoomed ? 'Ver o DF inteiro' : 'Aproximar o centro'}
        </Button>
      </div>

      <div className="rounded-2xl bg-muted px-4 py-3 text-sm" aria-live="polite">
        {selected ? (
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="font-display text-base font-bold">
                {selected.name}
                {selected.region_id === myRegionId && (
                  <span className="ml-2 text-xs font-semibold text-muted-foreground">sua região</span>
                )}
              </p>
              <p className="text-muted-foreground">
                {selected.score === null
                  ? `${isWarm(selected) ? 'Aquecendo: já tem gente daqui no rank.' : 'Ainda fria.'} Esquenta quando ${RANK_RULES.minRegionParticipants} pessoas pontuarem no mês.`
                  : `${selected.place}º lugar · ${selected.participants} pessoas`}
              </p>
            </div>
            {selected.score !== null && (
              <p className="shrink-0 text-right">
                <span className="block font-display text-2xl font-extrabold tabular-nums">{formatPoints(Math.round(Number(selected.score)))}</span>
                <span className="text-xs text-muted-foreground">nota</span>
              </p>
            )}
          </div>
        ) : (
          <p className="text-muted-foreground">Toque em uma região para ver os números.</p>
        )}
      </div>
      <p className="text-xs text-muted-foreground">Contornos aproximados.</p>
    </div>
  );
}
