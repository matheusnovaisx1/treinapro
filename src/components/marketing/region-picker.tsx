'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DF_MAP } from '@/lib/df-map';
import { DF_REGIONS, REGION_KEY } from '@/lib/df-regions';
import { cn } from '@/lib/utils';

const byName = Object.entries(DF_REGIONS)
  .map(([id, name]) => ({ id: Number(id), name }))
  .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));

/** O DF frio, e a região que a pessoa escolhe pega fogo. Não mostra dado do rank. */
export function RegionPicker({ signupHref }: { signupHref: string }) {
  const [id, setId] = useState<number | null>(null);
  const shape = id ? DF_MAP[id] : null;

  function choose(next: number) {
    setId(next);
    try {
      localStorage.setItem(REGION_KEY, String(next));
    } catch {
      // Sem armazenamento, a pessoa só escolhe a região de novo ao entrar no rank.
    }
  }

  return (
    <div>
      {/* O mapa repete o que a lista faz, então só a lista aparece para leitor de tela e teclado. */}
      <svg viewBox="0 6 1000 594" className="w-full" aria-hidden>
        {byName.map((r) => (
          <path
            key={r.id}
            d={DF_MAP[r.id].d}
            onClick={() => choose(r.id)}
            vectorEffect="non-scaling-stroke"
            strokeWidth={1.5}
            strokeLinejoin="round"
            style={{ fill: 'var(--heat-cold)', fillOpacity: 0.65 + (r.id % 4) * 0.1 }}
            className="cursor-pointer stroke-background transition-opacity hover:opacity-75"
          />
        ))}
        {shape && (
          <g key={id} className="tp-ignite pointer-events-none" style={{ transformOrigin: `${shape.x}px ${shape.y}px` }}>
            <path
              d={shape.d}
              vectorEffect="non-scaling-stroke"
              strokeWidth={4}
              strokeLinejoin="round"
              className="stroke-gold"
              style={{ fill: 'var(--heat-4)' }}
            />
            <text x={shape.x} y={shape.y} fontSize={52} textAnchor="middle" dominantBaseline="central">
              🔥
            </text>
          </g>
        )}
      </svg>

      <div className={cn('mt-4 rounded-3xl border bg-card p-4 sm:p-5', id && 'border-2 border-accent')}>
        <label htmlFor="regiao" className="font-display text-lg font-bold">
          {id ? 'Sua região conta com você' : 'De onde você é?'}
        </label>
        <p className="mt-1 text-sm text-muted-foreground">
          {id ? 'Registre 20 minutos de treino no dia e ela já soma pontos.' : 'Toque no mapa ou escolha na lista.'}
        </p>
        <div className="mt-3 flex flex-col gap-3 sm:flex-row">
          <select
            id="regiao"
            value={id ?? ''}
            onChange={(e) => choose(Number(e.target.value))}
            className="h-12 w-full rounded-xl border-2 border-input bg-background px-3 text-base font-bold"
          >
            <option value="" disabled>
              Escolha sua região
            </option>
            {byName.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
          {id && (
            <Button size="lg" variant="accent" asChild>
              <Link href={signupHref}>
                Treinar por ela <ArrowRight className="h-5 w-5" />
              </Link>
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
