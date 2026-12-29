'use client';

import { useEffect, useMemo, useState } from 'react';
import { Play, CheckCircle2, Circle, Timer } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ExerciseThumb } from '@/components/exercise-thumb';
import { heroButton, WorkoutHero } from '@/components/aluno/workout-hero';
import { Input } from '@/components/ui/input';
import { PseModal } from '@/components/aluno/pse-modal';
import { cn, exerciseHelpUrl, plural } from '@/lib/utils';
import { clearSession, loadSession, saveSession, sessionKey } from '@/lib/workout-session';
import { formatScheme, groupConsecutive, supersetLabel, formatClock } from '@/lib/workout-format';

export type LoadEntry = { weight?: string; reps?: string };

type Exercise = {
  uid?: string;
  exercise_id: string;
  name: string;
  sets: number;
  reps: string;
  rest_seconds: number;
  notes?: string;
  video_url?: string | null;
  category?: string | null;
  unit?: 'reps' | 'seg' | null;
  group?: string | null;
};

export function WorkoutRunner({
  workoutId,
  studentId,
  dayKey,
  dayLabel,
  exercises,
  lastLoads = {},
  bestLoads = {},
  activeDays = [],
}: {
  workoutId: string;
  studentId: string;
  dayKey: string;
  dayLabel: string;
  exercises: Exercise[];
  lastLoads?: Record<string, LoadEntry>;
  bestLoads?: Record<string, number>;
  activeDays?: string[];
}) {
  const [pseOpen, setPseOpen] = useState(false);
  const [startAt, setStartAt] = useState<number | null>(null);
  const [now, setNow] = useState<number>(Date.now());
  const [done, setDone] = useState<Set<string>>(new Set());
  const [finalDuration, setFinalDuration] = useState<number>(0);
  const [loads, setLoads] = useState<Record<string, LoadEntry>>({});
  const [records, setRecords] = useState<{ name: string; weight: number }[]>([]);
  const [restEndsAt, setRestEndsAt] = useState<number | null>(null);

  // Retoma o treino que estava em andamento neste aparelho.
  const storageKey = sessionKey(studentId, workoutId, dayKey);
  useEffect(() => {
    const saved = loadSession(storageKey);
    if (!saved) return;
    setStartAt(saved.startAt);
    setNow(Date.now());
    setDone(new Set(saved.done));
    setLoads(saved.loads);
    setRestEndsAt(saved.restEndsAt);
  }, [storageKey]);

  // Enquanto não for registrado, cada mudança fica guardada.
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    if (startAt === null || saved) return;
    saveSession(storageKey, { startAt, done: Array.from(done), loads, restEndsAt });
  }, [storageKey, startAt, done, loads, restEndsAt, saved]);

  function handleSaved() {
    setSaved(true);
    clearSession(storageKey);
  }

  function setLoad(exerciseId: string, patch: LoadEntry) {
    setLoads((prev) => ({ ...prev, [exerciseId]: { ...prev[exerciseId], ...patch } }));
  }

  function startRest(seconds: number) {
    if (seconds > 0) {
      setRestEndsAt(Date.now() + seconds * 1000);
      if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(30);
    }
  }

  const started = startAt !== null;

  // Cronômetro: atualiza a cada segundo enquanto o treino está em andamento.
  useEffect(() => {
    if (!started || pseOpen) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [started, pseOpen]);

  const elapsed = started ? Math.floor((now - startAt!) / 1000) : 0;
  const restRemaining = restEndsAt ? Math.max(0, Math.ceil((restEndsAt - now) / 1000)) : 0;

  // Ao acabar o descanso, avisa (vibra) e some a barra.
  useEffect(() => {
    if (restEndsAt && restRemaining === 0) {
      if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(200);
      setRestEndsAt(null);
    }
  }, [restEndsAt, restRemaining]);

  const keyFor = useMemo(() => {
    return (ex: Exercise, index: number) => ex.uid ?? `i-${index}`;
  }, []);

  function start() {
    const t = Date.now();
    setStartAt(t);
    setNow(t);
  }

  function toggleDone(key: string) {
    setDone((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function finish() {
    setFinalDuration(elapsed);
    setRestEndsAt(null);

    // Detecta recordes pessoais: peso informado maior que o melhor anterior.
    const recs: { name: string; weight: number }[] = [];
    for (const ex of exercises) {
      const w = parseFloat(String(loads[ex.exercise_id]?.weight ?? '').replace(',', '.'));
      const prev = bestLoads[ex.exercise_id];
      if (!isNaN(w) && w > 0 && prev !== undefined && w > prev) recs.push({ name: ex.name, weight: w });
    }
    setRecords(recs);

    setPseOpen(true);
  }

  const total = exercises.length;
  const doneCount = exercises.filter((ex, i) => done.has(keyFor(ex, i))).length;

  return (
    <div className="space-y-4 pb-4">
      {!started ? (
        <WorkoutHero
          headingLevel="h1"
          eyebrow={dayLabel.toLowerCase().startsWith('treino') ? 'Tudo pronto' : `Treino ${dayKey}`}
          dayKey={dayKey}
          title={dayLabel}
          detail={plural(total, 'exercício')}
        >
          <Button className={heroButton} onClick={start}>
            <Play className="h-5 w-5 fill-current" /> Iniciar treino
          </Button>
        </WorkoutHero>
      ) : (
        <>
          <h1 className="font-display text-2xl font-bold">{dayLabel}</h1>
          {/* Placar do treino: acompanha a rolagem. */}
          <div className="tp-sticky sticky top-[calc(0.5rem+env(safe-area-inset-top))] z-30 rounded-2xl bg-accent px-4 py-3 text-accent-foreground shadow-lg">
            <div className="flex items-center justify-between gap-3 font-display font-extrabold">
              <span className="flex items-center gap-2 text-2xl tabular-nums">
                <Timer className="h-5 w-5" />
                {formatClock(elapsed)}
              </span>
              <span className="text-sm">
                {doneCount}/{total} feitos
              </span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-accent-foreground/20">
              <div
                className="h-full rounded-full bg-accent-foreground transition-[width] duration-300"
                style={{ width: `${total ? (doneCount / total) * 100 : 0}%` }}
              />
            </div>
          </div>
        </>
      )}

      <p className="px-1 text-sm font-semibold text-muted-foreground">
        {started ? 'Toque no exercício quando terminar' : 'O que você vai fazer'}
      </p>

      <div className="space-y-3">
        {groupConsecutive(exercises).map((block, bi) => {
          const cards = block.map((ex) => {
            const idx = exercises.indexOf(ex);
            const key = keyFor(ex, idx);
            const isDone = done.has(key);
            return (
              <Card
                key={key}
                onClick={started ? () => toggleDone(key) : undefined}
                className={cn(
                  started && 'cursor-pointer transition-colors',
                  isDone && 'border-success/60 bg-success/10'
                )}
              >
                <CardContent className="flex items-start gap-3 p-4">
                  {!started && (
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-bold text-muted-foreground">
                      {idx + 1}
                    </span>
                  )}
                  {started && (
                    <button
                      type="button"
                      aria-label={isDone ? 'Desmarcar' : 'Marcar como concluído'}
                      className="shrink-0"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleDone(key);
                      }}
                    >
                      {isDone ? (
                        <CheckCircle2 className="h-8 w-8 fill-success text-success-foreground" />
                      ) : (
                        <Circle className="h-8 w-8 text-muted-foreground" />
                      )}
                    </button>
                  )}
                  <ExerciseThumb category={ex.category} videoUrl={ex.video_url} />
                  <div className="min-w-0 flex-1">
                    <p className={cn('font-display font-bold leading-tight', isDone && 'text-muted-foreground line-through')}>{ex.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {formatScheme(ex)}, pausa de {ex.rest_seconds}s
                    </p>
                    {ex.notes && <p className="text-xs text-muted-foreground">{ex.notes}</p>}
                    <a
                      href={exerciseHelpUrl(ex.name, ex.video_url)}
                      target="_blank"
                      rel="noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-1 py-1 text-xs font-semibold text-accent hover:underline"
                    >
                      <Play className="h-3 w-3" /> Como fazer
                    </a>
                    {started && (
                      <div className="mt-2 flex flex-wrap items-center gap-2" onClick={(e) => e.stopPropagation()}>
                        <Input
                          type="number"
                          inputMode="decimal"
                          className="h-10 w-20 px-3"
                          placeholder={lastLoads[ex.exercise_id]?.weight ? `${lastLoads[ex.exercise_id].weight}kg` : 'kg'}
                          value={loads[ex.exercise_id]?.weight ?? ''}
                          onChange={(e) => setLoad(ex.exercise_id, { weight: e.target.value })}
                          aria-label="Peso em kg"
                        />
                        <span className="text-xs text-muted-foreground">×</span>
                        <Input
                          className="h-10 w-[4.5rem] px-3"
                          placeholder={lastLoads[ex.exercise_id]?.reps ?? 'reps'}
                          value={loads[ex.exercise_id]?.reps ?? ''}
                          onChange={(e) => setLoad(ex.exercise_id, { reps: e.target.value })}
                          aria-label="Repetições feitas"
                        />
                        {lastLoads[ex.exercise_id]?.weight && (
                          <span className="text-xs text-muted-foreground">última: {lastLoads[ex.exercise_id].weight}kg</span>
                        )}
                        {ex.rest_seconds > 0 && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="ml-auto h-10"
                            onClick={() => startRest(ex.rest_seconds)}
                          >
                            <Timer className="h-3.5 w-3.5" /> Descansar {ex.rest_seconds}s
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          });
          return block.length > 1 ? (
            <div key={bi} className="space-y-2 rounded-xl border border-accent/40 bg-accent/5 p-2">
              <span className="ml-1 text-xs font-semibold text-accent">
                {supersetLabel(block.length)} · faça em sequência, sem descanso entre eles
              </span>
              {cards}
            </div>
          ) : (
            <div key={bi} className="space-y-3">
              {cards}
            </div>
          );
        })}
      </div>

      {started && (
        <Button size="lg" variant="success" className="w-full" onClick={finish}>
          <CheckCircle2 className="h-5 w-5" />
          {doneCount < total ? `Concluir treino (${doneCount}/${total})` : 'Concluir treino'}
        </Button>
      )}

      {/* Barra de descanso: fica acima da navegação inferior no mobile. */}
      {restEndsAt && restRemaining > 0 && (
        <div className="tp-dock fixed inset-x-0 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-40 mx-auto max-w-3xl px-4 sm:bottom-4">
          <div className="flex items-center gap-3 rounded-xl border bg-primary px-4 py-3 text-primary-foreground shadow-lg">
            <Timer className="h-5 w-5 text-accent" />
            <span className="font-display text-2xl font-bold tabular-nums">{formatClock(restRemaining)}</span>
            <span className="text-sm text-white/70">descanso</span>
            <div className="ml-auto flex gap-2">
              <Button
                size="sm"
                variant="ghost"
                className="text-white hover:bg-white/10"
                onClick={() => setRestEndsAt((v) => (v ? v + 15000 : null))}
              >
                +15s
              </Button>
              <Button size="sm" variant="accent" onClick={() => setRestEndsAt(null)}>
                Pular
              </Button>
            </div>
          </div>
        </div>
      )}

      <PseModal
        open={pseOpen}
        onOpenChange={setPseOpen}
        onSaved={handleSaved}
        workoutId={workoutId}
        studentId={studentId}
        dayKey={dayKey}
        dayLabel={dayLabel}
        exerciseCount={exercises.length}
        durationSeconds={finalDuration}
        loads={Object.fromEntries(
          Object.entries(loads).filter(([, v]) => v && (v.weight || v.reps))
        )}
        records={records}
        activeDays={activeDays}
      />
    </div>
  );
}
