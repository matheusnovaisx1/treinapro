'use client';

import { useCallback, useEffect, useState } from 'react';
import { Check, CheckCircle2, Circle, Play, Timer } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ExerciseHowTo } from '@/components/exercise-how-to';
import { ExerciseThumb } from '@/components/exercise-thumb';
import { PageHeader } from '@/components/nav/page-header';
import { heroButton, WorkoutHero } from '@/components/aluno/workout-hero';
import { Input } from '@/components/ui/input';
import { PseModal } from '@/components/aluno/pse-modal';
import { cn, plural } from '@/lib/utils';
import { clearSession, loadSession, saveSession, sessionKey } from '@/lib/workout-session';
import { playRestOver, prepareRestSound } from '@/lib/sound';
import { useWakeLock } from '@/lib/use-wake-lock';
import { endWorkoutActivity, getWorkoutActivityState, syncWorkoutActivity, type WorkoutActivityExercise, type WorkoutActivityState, type WorkoutActivitySnapshot } from '@/lib/workout-live-activity';
import { formatScheme, groupConsecutive, restAfterSet, supersetLabel, formatClock, tapSet } from '@/lib/workout-format';

const keyFor = (ex: Exercise, index: number) => ex.uid ?? `i-${index}`;
const setCount = (ex: Exercise) => Math.max(1, Number(ex.sets) || 1);

function activitySnapshot(
  sessionID: string,
  workoutName: string,
  startedAt: number,
  exercises: Exercise[],
  setsDone: Record<string, number>,
  restEndsAt: number | null
): WorkoutActivitySnapshot {
  const activityExercises: WorkoutActivityExercise[] = exercises.map((ex, index) => ({
    name: ex.name,
    totalSets: setCount(ex),
    restSeconds: Math.max(0, Number(ex.rest_seconds) || 0),
    restsAfterSet: !ex.group || ex.group !== exercises[index + 1]?.group,
  }));
  const completedSets = exercises.map((ex, index) => setsDone[keyFor(ex, index)] ?? 0);
  const firstIncomplete = exercises.findIndex((ex, index) => completedSets[index] < setCount(ex));
  return {
    sessionID,
    workoutName,
    startedAt,
    currentIndex: firstIncomplete >= 0 ? firstIncomplete : Math.max(0, exercises.length - 1),
    completedSets,
    restEndsAt,
    updatedAt: Date.now(),
    exercises: activityExercises,
  };
};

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
  userId,
  healthConsented = false,
  dayKey,
  dayLabel,
  exercises,
  lastLoads = {},
  bestLoads = {},
  activeDays = [],
  canLogInRank = false,
}: {
  workoutId: string;
  studentId: string;
  userId: string;
  healthConsented?: boolean;
  dayKey: string;
  dayLabel: string;
  exercises: Exercise[];
  lastLoads?: Record<string, LoadEntry>;
  bestLoads?: Record<string, number>;
  activeDays?: string[];
  canLogInRank?: boolean;
}) {
  const [pseOpen, setPseOpen] = useState(false);
  const [startAt, setStartAt] = useState<number | null>(null);
  const [now, setNow] = useState<number>(Date.now());
  const [setsDone, setSetsDone] = useState<Record<string, number>>({});
  const [finalDuration, setFinalDuration] = useState<number>(0);
  const [finishedAt, setFinishedAt] = useState<number | null>(null);
  const [loads, setLoads] = useState<Record<string, LoadEntry>>({});
  const [records, setRecords] = useState<{ name: string; weight: number }[]>([]);
  const [performedExercises, setPerformedExercises] = useState<string[]>([]);
  const [restEndsAt, setRestEndsAt] = useState<number | null>(null);
  const [saved, setSaved] = useState(false);

  // Retoma o treino que estava em andamento neste aparelho.
  const storageKey = sessionKey(studentId, workoutId, dayKey);
  const [liveActivityReady, setLiveActivityReady] = useState(false);

  const applyLiveActivityState = useCallback((state: WorkoutActivityState) => {
    if (!state.active || typeof state.startedAt !== 'number') return;
    setStartAt(state.startedAt);
    setNow(Date.now());
    setSetsDone(Object.fromEntries(exercises.map((ex, index) => [keyFor(ex, index), state.completedSets?.[index] ?? 0])));
    setRestEndsAt(state.restEndsAt ?? null);
  }, [exercises]);

  useEffect(() => {
    let cancelled = false;
    async function restore() {
      const state = await getWorkoutActivityState(storageKey);
      if (!cancelled && state?.active) applyLiveActivityState(state);
      return state;
    }
    void restore().finally(() => {
      if (!cancelled) setLiveActivityReady(true);
    });
    const restoreOnForeground = () => {
      if (document.visibilityState === 'visible') void restore();
    };
    document.addEventListener('visibilitychange', restoreOnForeground);
    window.addEventListener('focus', restoreOnForeground);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', restoreOnForeground);
      window.removeEventListener('focus', restoreOnForeground);
    };
  }, [storageKey, exercises, applyLiveActivityState]);

  useEffect(() => {
    if (startAt === null || saved || pseOpen || !liveActivityReady) return;
    const snapshot = activitySnapshot(storageKey, dayLabel, startAt, exercises, setsDone, restEndsAt);
    let cancelled = false;
    void syncWorkoutActivity(snapshot).then((state) => {
      if (!cancelled && state?.active && (state.updatedAt ?? 0) > snapshot.updatedAt) applyLiveActivityState(state);
    });
    return () => {
      cancelled = true;
    };
  }, [storageKey, dayLabel, startAt, setsDone, restEndsAt, saved, pseOpen, liveActivityReady, exercises, applyLiveActivityState]);

  useEffect(() => {
    const saved = loadSession(storageKey);
    if (!saved) return;
    setStartAt(saved.startAt);
    setNow(Date.now());
    setSetsDone(saved.sets);
    setLoads(saved.loads);
    setRestEndsAt(saved.restEndsAt);
  }, [storageKey]);

  // Enquanto não for registrado, cada mudança fica guardada.
  useEffect(() => {
    if (startAt === null || saved) return;
    saveSession(storageKey, { startAt, sets: setsDone, loads, restEndsAt });
  }, [storageKey, startAt, setsDone, loads, restEndsAt, saved]);

  function handleSaved() {
    setSaved(true);
    clearSession(storageKey);
  }

  function setLoad(exerciseId: string, patch: LoadEntry) {
    setLoads((prev) => ({ ...prev, [exerciseId]: { ...prev[exerciseId], ...patch } }));
  }

  function startRest(seconds: number) {
    if (seconds > 0) {
      setNow(Date.now());
      setRestEndsAt(Date.now() + seconds * 1000);
      prepareRestSound();
      if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(30);
    }
  }

  const started = startAt !== null;
  useWakeLock(started && !saved);

  // Cronômetro: atualiza a cada segundo enquanto o treino está em andamento.
  useEffect(() => {
    if (!started || pseOpen) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [started, pseOpen]);

  const elapsed = started ? Math.floor((now - startAt!) / 1000) : 0;
  const restRemaining = restEndsAt ? Math.max(0, Math.ceil((restEndsAt - now) / 1000)) : 0;

  // Ao acabar o descanso, avisa (som e vibração) e some a barra.
  useEffect(() => {
    if (restEndsAt && restRemaining === 0) {
      if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(200);
      playRestOver();
      setRestEndsAt(null);
    }
  }, [restEndsAt, restRemaining]);

  function start() {
    const t = Date.now();
    setStartAt(t);
    setNow(t);
  }

  const isComplete = (ex: Exercise, sets: Record<string, number>) => (sets[keyFor(ex, exercises.indexOf(ex))] ?? 0) >= setCount(ex);

  function toggleDone(ex: Exercise, key: string) {
    setSetsDone((prev) => ({ ...prev, [key]: isComplete(ex, prev) ? 0 : setCount(ex) }));
  }

  // Marca a série e, se ela foi feita agora, já começa o descanso.
  function markSet(ex: Exercise, key: string, block: Exercise[], n: number) {
    const before = setsDone[key] ?? 0;
    const after = tapSet(before, n);
    const next = { ...setsDone, [key]: after };
    setSetsDone(next);
    if (after > before) {
      const rest = restAfterSet(ex, block, exercises.every((e) => isComplete(e, next)));
      if (rest) startRest(rest);
      else setRestEndsAt(null);
    }
  }

  function finish() {
    if (startAt === null) return;
    const endedAt = Date.now();
    setFinalDuration(Math.floor((endedAt - startAt) / 1000));
    setFinishedAt(endedAt);
    setRestEndsAt(null);
    void endWorkoutActivity(storageKey);
    setPerformedExercises(exercises.flatMap((ex, index) => (setsDone[keyFor(ex, index)] ?? 0) > 0 ? [ex.name] : []));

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
  const doneCount = exercises.filter((ex) => isComplete(ex, setsDone)).length;

  return (
    <div className="space-y-4 pb-4">
      {!started && <PageHeader title="Seu treino" back={{ href: '/aluno/treinos', label: 'Treinos' }} />}
      {!started ? (
        <WorkoutHero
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
          {/* Sair não perde nada: o treino em andamento fica guardado no aparelho. */}
          <PageHeader title={dayLabel} back={{ href: '/aluno/treinos', label: 'Treinos' }} />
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
        {started ? 'Toque no número ao terminar cada série. O descanso começa sozinho.' : 'O que você vai fazer'}
      </p>

      <div className="space-y-3">
        {groupConsecutive(exercises).map((block, bi) => {
          const cards = block.map((ex) => {
            const idx = exercises.indexOf(ex);
            const key = keyFor(ex, idx);
            const isDone = isComplete(ex, setsDone);
            const last = lastLoads[ex.exercise_id];
            return (
              <Card
                key={key}
                className={cn('transition-colors', isDone && 'border-success/60 bg-success/10')}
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
                      aria-label={isDone ? `Desmarcar ${ex.name}` : `Marcar ${ex.name} inteiro como feito`}
                      className="shrink-0"
                      onClick={() => toggleDone(ex, key)}
                    >
                      {isDone ? (
                        <CheckCircle2 className="h-8 w-8 fill-success text-success-foreground" />
                      ) : (
                        <Circle className="h-8 w-8 text-muted-foreground" />
                      )}
                    </button>
                  )}
                  <ExerciseThumb name={ex.name} category={ex.category} videoUrl={ex.video_url} />
                  <div className="min-w-0 flex-1">
                    <p className={cn('font-display font-bold leading-tight', isDone && 'text-muted-foreground line-through')}>{ex.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {formatScheme(ex)}, pausa de {ex.rest_seconds}s
                    </p>
                    {ex.notes && <p className="text-xs text-muted-foreground">{ex.notes}</p>}
                    <ExerciseHowTo name={ex.name} videoUrl={ex.video_url} />
                    {started && (
                      <div className="mt-3 space-y-3">
                        <div className="flex flex-wrap gap-2" role="group" aria-label={`Séries de ${ex.name}`}>
                          {Array.from({ length: setCount(ex) }, (_, i) => i + 1).map((n) => {
                            const made = (setsDone[key] ?? 0) >= n;
                            return (
                              <button
                                key={n}
                                type="button"
                                aria-pressed={made}
                                aria-label={`Série ${n}`}
                                onClick={() => markSet(ex, key, block, n)}
                                className={cn(
                                  'flex h-11 w-11 items-center justify-center rounded-full border-2 font-display text-lg font-extrabold transition-colors active:scale-95',
                                  made ? 'border-success bg-success text-success-foreground' : 'border-muted-foreground/40'
                                )}
                              >
                                {made ? <Check className="h-5 w-5" strokeWidth={3} /> : n}
                              </button>
                            );
                          })}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <Input
                            type="number"
                            inputMode="decimal"
                            className="h-11 w-20 px-3"
                            placeholder="kg"
                            value={loads[ex.exercise_id]?.weight ?? ''}
                            onChange={(e) => setLoad(ex.exercise_id, { weight: e.target.value })}
                            aria-label={`Peso em kg de ${ex.name}`}
                          />
                          <span className="text-xs text-muted-foreground">×</span>
                          <Input
                            className="h-11 w-[4.5rem] px-3"
                            placeholder={ex.unit === 'seg' ? 'seg' : 'reps'}
                            value={loads[ex.exercise_id]?.reps ?? ''}
                            onChange={(e) => setLoad(ex.exercise_id, { reps: e.target.value })}
                            aria-label={`Repetições feitas de ${ex.name}`}
                          />
                          {last?.weight && !loads[ex.exercise_id]?.weight && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-11"
                              onClick={() => setLoad(ex.exercise_id, { weight: last.weight, ...(last.reps ? { reps: last.reps } : {}) })}
                            >
                              Repetir {last.weight}kg
                            </Button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          });
          return block.length > 1 ? (
            <div key={bi} className="space-y-2 rounded-2xl bg-accent/10 p-2">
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
        <div className="tp-dock fixed inset-x-0 bottom-[calc(4.75rem+env(safe-area-inset-bottom)+var(--tp-lift,0px))] z-40 mx-auto max-w-3xl px-4 lg:bottom-4">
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
        userId={userId}
        healthConsented={healthConsented}
        sessionStartedAt={startAt ?? undefined}
        sessionEndedAt={finishedAt ?? undefined}
        open={pseOpen}
        onOpenChange={setPseOpen}
        onSaved={handleSaved}
        workoutId={workoutId}
        studentId={studentId}
        dayKey={dayKey}
        dayLabel={dayLabel}
        exerciseCount={exercises.length}
        performedExercises={performedExercises}
        durationSeconds={finalDuration}
        loads={Object.fromEntries(
          Object.entries(loads).filter(([, v]) => v && (v.weight || v.reps))
        )}
        records={records}
        activeDays={activeDays}
        canLogInRank={canLogInRank}
      />
    </div>
  );
}
