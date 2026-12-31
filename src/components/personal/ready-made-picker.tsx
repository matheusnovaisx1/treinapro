'use client';

import { ChevronRight } from 'lucide-react';
import { nanoid } from 'nanoid';
import { copyDays, type ReadyMade } from '@/lib/ready-made';
import type { WorkoutDay } from '@/components/personal/workout-day-editor';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { plural } from '@/lib/utils';

/** Atalho para não montar do zero. Some quando o treino já tem exercícios. */
export function ReadyMadePicker({
  options,
  onPick,
}: {
  options: ReadyMade[];
  onPick: (option: ReadyMade, days: WorkoutDay[]) => void;
}) {
  if (!options.length) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Comece de um treino pronto</CardTitle>
        <p className="text-sm text-muted-foreground">Toque em um e ajuste o que quiser. Os do app são sugestões gerais: confira antes de enviar.</p>
      </CardHeader>
      <CardContent className="divide-y">
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            onClick={() => onPick(o, copyDays(o.days, () => nanoid(8)))}
            className="flex min-h-14 w-full items-center gap-3 py-3 text-left"
          >
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{o.name}</span>
              <span className="block text-sm text-muted-foreground">
                {o.detail}. {plural(o.days.length, 'dia')} de treino.
              </span>
            </span>
            <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
          </button>
        ))}
      </CardContent>
    </Card>
  );
}
