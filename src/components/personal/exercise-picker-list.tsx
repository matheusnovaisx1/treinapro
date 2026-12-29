'use client';

import { Check, Dumbbell, Plus } from 'lucide-react';
import type { ExerciseRow } from '@/components/personal/exercise-grid';
import { cn, youtubeThumbnail } from '@/lib/utils';

// Lista compacta para escolher exercícios: no celular cabem vários por tela.
export function ExercisePickerList({
  exercises,
  selectedIds,
  onPick,
}: {
  exercises: ExerciseRow[];
  selectedIds?: Set<string>;
  onPick: (exercise: ExerciseRow) => void;
}) {
  if (!exercises.length) {
    return <p className="py-10 text-center text-sm text-muted-foreground">Nenhum exercício encontrado.</p>;
  }

  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {exercises.map((ex) => {
        const thumb = youtubeThumbnail(ex.video_url);
        const selected = selectedIds?.has(ex.id) ?? false;
        return (
          <button
            key={ex.id}
            type="button"
            aria-pressed={selectedIds ? selected : undefined}
            onClick={() => onPick(ex)}
            className={cn(
              'flex items-center gap-3 rounded-xl border bg-card p-2 pr-3 text-left transition-colors',
              selected && 'border-accent bg-accent/10',
            )}
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted text-muted-foreground">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {thumb ? (
                <img src={thumb} alt="" loading="lazy" className="h-full w-full object-cover" />
              ) : (
                <Dumbbell className="h-5 w-5" />
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium leading-tight">{ex.name}</span>
              <span className="block truncate text-xs text-muted-foreground">
                {[ex.category, ex.equipment, !ex.is_public && 'Seu exercício'].filter(Boolean).join(' · ')}
              </span>
            </span>
            {selected ? (
              <Check className="h-5 w-5 shrink-0 text-accent" />
            ) : (
              <Plus className="h-5 w-5 shrink-0 text-muted-foreground" />
            )}
          </button>
        );
      })}
    </div>
  );
}
