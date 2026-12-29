'use client';

import { useState } from 'react';
import { SportMascot, SPORTS } from '@/components/ui/sport-mascots';

const PER_LOADING = 3;
let next = 0;

// A primeira tela começa sempre no peso, para o servidor e o navegador desenharem
// o mesmo. Cada carregamento seguinte começa no próximo esporte da fila.
function takeTurn() {
  const start = next;
  if (typeof window !== 'undefined') next = (start + 1) % SPORTS.length;
  return start;
}

/** Tela de carregamento: o mascote alterna entre esportes até a página abrir. */
export function LoadingAnimation({ label = 'Carregando…' }: { label?: string }) {
  const [start] = useState(takeTurn);
  return (
    <div role="status" className="tp-loading flex min-h-[55vh] items-center justify-center">
      <span className="sr-only">{label}</span>
      <div aria-hidden className="grid justify-items-center">
        {Array.from({ length: PER_LOADING }, (_, i) => (
          <SportMascot key={i} index={start + i} />
        ))}
      </div>
    </div>
  );
}
