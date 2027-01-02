'use client';

import { useState } from 'react';
import { Share2 } from 'lucide-react';
import { WorkoutStoryEditor } from '@/components/aluno/workout-story-editor';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { formatDate } from '@/lib/utils';
import { formatDurationLabel } from '@/lib/workout-format';

export type WorkoutHistoryEntry = {
  id: string;
  workoutName: string;
  dayLabel: string;
  completedAt: string;
  durationSeconds: number | null;
  pse: number | null;
  comment: string | null;
  streak: number;
  exercises: {
    name: string;
    sets: number | null;
    reps: string | null;
    restSeconds: number | null;
    load: { weight?: string; reps?: string } | null;
  }[];
};

export function WorkoutHistoryList({ entries }: { entries: WorkoutHistoryEntry[] }) {
  const [selected, setSelected] = useState<WorkoutHistoryEntry | null>(null);
  const [customizing, setCustomizing] = useState(false);

  function close() {
    setSelected(null);
    setCustomizing(false);
  }

  return (
    <>
      <ul className="rounded-3xl bg-card px-5">
        {entries.map((entry) => (
          <li key={entry.id} className="border-b last:border-0">
            <button
              type="button"
              onClick={() => {
                setSelected(entry);
                setCustomizing(false);
              }}
              aria-haspopup="dialog"
              aria-label={`Ver detalhes de ${entry.dayLabel}, ${formatDate(entry.completedAt)}`}
              className="flex min-h-16 w-full items-center justify-between gap-3 py-3.5 text-left"
            >
              <span className="min-w-0">
                <span className="block truncate font-bold">{entry.dayLabel}</span>
                <span className="block text-sm text-muted-foreground">
                  {formatDate(entry.completedAt)}
                  {!!entry.durationSeconds && `, ${Math.max(1, Math.round(entry.durationSeconds / 60))} min`}
                </span>
                {entry.comment && <span className="block truncate text-sm text-muted-foreground">“{entry.comment}”</span>}
              </span>
              <span className="flex shrink-0 items-center gap-2">
                {entry.pse !== null && <Badge variant={entry.pse >= 8 ? 'destructive' : 'secondary'}>Esforço {entry.pse}</Badge>}
                <span aria-hidden className="text-lg text-muted-foreground">›</span>
              </span>
            </button>
          </li>
        ))}
      </ul>

      <Dialog open={!!selected} onOpenChange={(open) => { if (!open) close(); }}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
          {selected && customizing ? (
            <WorkoutStoryEditor
              dayLabel={`${selected.workoutName} · ${selected.dayLabel}`}
              exerciseCount={selected.exercises.length}
              exerciseNames={selected.exercises.map((exercise) => exercise.name)}
              pse={selected.pse}
              durationSeconds={selected.durationSeconds ?? undefined}
              streak={selected.streak}
              records={[]}
              onBack={() => setCustomizing(false)}
            />
          ) : selected ? (
            <div className="space-y-5">
              <DialogHeader>
                <DialogTitle>{selected.dayLabel}</DialogTitle>
                <DialogDescription>
                  {selected.workoutName} · {formatDate(selected.completedAt)}
                </DialogDescription>
              </DialogHeader>

              <dl className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-2xl bg-muted px-2 py-3">
                  <dt className="text-xs text-muted-foreground">Tempo</dt>
                  <dd className="font-display text-lg font-extrabold tabular-nums">
                    {selected.durationSeconds ? formatDurationLabel(selected.durationSeconds) : '–'}
                  </dd>
                </div>
                <div className="rounded-2xl bg-muted px-2 py-3">
                  <dt className="text-xs text-muted-foreground">Exercícios</dt>
                  <dd className="font-display text-lg font-extrabold tabular-nums">{selected.exercises.length}</dd>
                </div>
                <div className="rounded-2xl bg-muted px-2 py-3">
                  <dt className="text-xs text-muted-foreground">Esforço</dt>
                  <dd className="font-display text-lg font-extrabold tabular-nums">{selected.pse === null ? '–' : `${selected.pse}/10`}</dd>
                </div>
              </dl>

              {selected.comment && (
                <div className="rounded-2xl bg-muted/60 p-3">
                  <p className="text-xs font-semibold text-muted-foreground">Comentário</p>
                  <p className="mt-1 text-sm">“{selected.comment}”</p>
                </div>
              )}

              <section>
                <h3 className="mb-2 font-display font-bold">Exercícios do treino</h3>
                {selected.exercises.length ? (
                  <ul className="divide-y rounded-2xl bg-muted/50 px-3">
                    {selected.exercises.map((exercise, index) => (
                      <li key={`${exercise.name}-${index}`} className="py-3">
                        <p className="font-semibold">{exercise.name}</p>
                        <p className="text-sm text-muted-foreground">
                          {exercise.sets ? `${exercise.sets} × ` : ''}{exercise.reps ?? 'Séries sem detalhe'}
                          {exercise.restSeconds ? ` · ${exercise.restSeconds}s de descanso` : ''}
                        </p>
                        {(exercise.load?.weight || exercise.load?.reps) && (
                          <p className="mt-1 text-sm">
                            Registrado: {[exercise.load.weight ? `${exercise.load.weight} kg` : null, exercise.load.reps ? `${exercise.load.reps} repetições` : null].filter(Boolean).join(' · ')}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="rounded-2xl bg-muted/50 p-3 text-sm text-muted-foreground">
                    Os exercícios deste treino não estão disponíveis no histórico.
                  </p>
                )}
              </section>

              <Button size="lg" variant="accent" className="w-full" onClick={() => setCustomizing(true)}>
                <Share2 className="h-4 w-4" /> Personalizar story
              </Button>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
