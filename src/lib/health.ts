// Transforma o que o app Saúde do iPhone registrou em atividades do rank.
// Regra: só entra o que um sensor mediu. Nada de cronômetro nem de digitação.

export type HealthSample = { value: number; startDate: string; endDate: string; sourceId?: string };
export type HealthWorkout = {
  workoutType: string;
  startDate: string;
  endDate: string;
  sourceId?: string;
  duration?: number;
  totalEnergyBurned?: number;
  platformId?: string;
  sourceName?: string;
  metadata?: Record<string, string>;
};
export type CompletedWorkoutMetrics = {
  calories: number | null;
  steps: number | null;
  exerciseSeconds: number;
  rankActivity: RankActivity;
};
export type RankActivity = { kind: 'musculacao' | 'aerobico'; start: string; end: string };

/** Passos por minuto de uma caminhada em ritmo de exercício. */
export const MIN_CADENCE = 100;
/** Caminhadas mais curtas são deslocamento do dia a dia, não treino. */
export const MIN_WALK_MINUTES = 10;
const SLOW_CADENCE = 40; // abaixo disso são passos soltos pela casa
const MAX_GAP_MS = 60_000; // parada curta, como um semáforo

const STRENGTH = new Set([
  'strengthTraining',
  'traditionalStrengthTraining',
  'functionalStrengthTraining',
  'weightlifting',
  'coreTraining',
  'crossTraining',
]);
const NOT_EXERCISE = new Set(['meditation', 'guidedBreathing', 'transition', 'preparationAndRecovery', 'cooldown']);

/**
 * O app Saúde usa "com.apple.Health" para o que a pessoa digita e
 * "com.apple.health.<id do aparelho>" para o que o iPhone ou o Apple Watch mede.
 */
export function isAppleSensor(sourceId?: string): boolean {
  return !!sourceId?.startsWith('com.apple.health.');
}

export function isTyped(sourceId?: string): boolean {
  return sourceId === 'com.apple.Health';
}

/** Resumo da leitura, mostrado só no aparelho para a pessoa entender por que pontuou ou não. */
export type HealthSummary = {
  steps: number;
  longestWalk: { minutes: number; cadence: number } | null;
  workouts: number;
  workoutsWithHeartRate: number;
  activeCaloriesKcal: number;
  exerciseMinutes: number;
  distanceMeters: number;
};

/** Total de passos medidos e a caminhada mais longa, mesmo que lenta demais para valer. */
export function summarizeSteps(samples: HealthSample[]): Pick<HealthSummary, 'steps' | 'longestWalk'> {
  // iPhone e relógio contam os mesmos passos; somar os dois dobraria o número.
  const bySource = new Map<string, HealthSample[]>();
  for (const s of samples) {
    if (!s.sourceId || !isAppleSensor(s.sourceId)) continue;
    const own = bySource.get(s.sourceId);
    if (own) own.push(s);
    else bySource.set(s.sourceId, [s]);
  }
  let steps = 0;
  let longest: { minutes: number; cadence: number } | null = null;
  for (const own of bySource.values()) {
    steps = Math.max(steps, own.reduce((sum, s) => sum + s.value, 0));
    for (const b of joinSteps(own, SLOW_CADENCE)) {
      const minutes = (b.end - b.start) / 60_000;
      if (!longest || minutes > longest.minutes) longest = { minutes, cadence: b.steps / minutes };
    }
  }
  return {
    steps: Math.round(steps),
    longestWalk: longest && { minutes: Math.floor(longest.minutes), cadence: Math.floor(longest.cadence) },
  };
}

/** Junta amostras de passos seguidas que tenham pelo menos este ritmo. */
function joinSteps(samples: HealthSample[], minCadence: number) {
  const moving = samples
    .map((s) => ({ start: Date.parse(s.startDate), end: Date.parse(s.endDate), steps: s.value }))
    .filter((s) => s.end > s.start && s.steps / ((s.end - s.start) / 60_000) >= minCadence)
    .sort((a, b) => a.start - b.start);

  const bouts: { start: number; end: number; steps: number }[] = [];
  for (const s of moving) {
    const last = bouts[bouts.length - 1];
    if (last && s.start - last.end <= MAX_GAP_MS) {
      last.end = Math.max(last.end, s.end);
      last.steps += s.steps;
    } else bouts.push({ ...s });
  }
  return bouts;
}

/** Caminhadas e corridas percebidas pelo aparelho, a partir das amostras de passos. */
export function walksFromSteps(samples: HealthSample[]): RankActivity[] {
  return joinSteps(
    samples.filter((s) => isAppleSensor(s.sourceId)),
    MIN_CADENCE
  )
    .filter((b) => b.end - b.start >= MIN_WALK_MINUTES * 60_000)
    .map((b) => ({ kind: 'aerobico', start: new Date(b.start).toISOString(), end: new Date(b.end).toISOString() }));
}

/** Treino que pode valer; falta confirmar com hasHeartRate. */
export function isCandidateWorkout(w: HealthWorkout): boolean {
  return !NOT_EXERCISE.has(w.workoutType) && !isTyped(w.sourceId) && w.metadata?.HKWasUserEntered !== '1';
}

export function workoutToActivity(w: HealthWorkout): RankActivity {
  return {
    kind: STRENGTH.has(w.workoutType) ? 'musculacao' : 'aerobico',
    start: new Date(w.startDate).toISOString(),
    end: new Date(w.endDate).toISOString(),
  };
}

type HealthReader = {
  readSamples(o: {
    dataType: 'steps' | 'heartRate' | 'calories' | 'exerciseTime' | 'distance';
    startDate: string;
    endDate: string;
    limit: number;
    ascending?: boolean;
  }): Promise<{ samples: HealthSample[] }>;
  queryAggregated?(o: {
    dataType: 'calories' | 'exerciseTime' | 'distance';
    startDate: string;
    endDate: string;
    bucket: 'day';
    aggregation: 'sum';
  }): Promise<{ samples: { value: number }[] }>;
  queryWorkouts(o: { startDate: string; endDate: string; limit: number }): Promise<{ workouts: HealthWorkout[] }>;
};

/**
 * Exige batimentos nas duas metades do treino. O celular sozinho não mede
 * batimentos, então isso separa um relógio no pulso de um cronômetro ligado.
 * Os valores não saem do aparelho.
 */
async function hasHeartRate(health: HealthReader, w: HealthWorkout): Promise<boolean> {
  const start = Date.parse(w.startDate);
  const end = Date.parse(w.endDate);
  const middle = (start + end) / 2;
  for (const [from, to] of [
    [start, middle],
    [middle, end],
  ]) {
    const { samples } = await health.readSamples({
      dataType: 'heartRate',
      startDate: new Date(from).toISOString(),
      endDate: new Date(to).toISOString(),
      limit: 5,
    });
    if (!samples.some((s) => !isTyped(s.sourceId))) return false;
  }
  return true;
}

/**
 * Lê as métricas do Apple Watch para a sessão que acabou de ser concluída.
 * Só associa um treino HealthKit medido por sensor e com batimentos nas duas
 * metades; passos duplicados entre iPhone e relógio são contados uma única vez.
 */
export async function readCompletedWorkoutMetrics(
  health: HealthReader,
  appStartDate: string,
  appEndDate: string
): Promise<CompletedWorkoutMetrics | null> {
  const appStart = Date.parse(appStartDate);
  const appEnd = Date.parse(appEndDate);
  if (!Number.isFinite(appStart) || !Number.isFinite(appEnd) || appEnd <= appStart) return null;

  const padding = 15 * 60_000;
  const { workouts } = await health.queryWorkouts({
    startDate: new Date(appStart - padding).toISOString(),
    endDate: new Date(appEnd + padding).toISOString(),
    limit: 100,
  });

  const matches = workouts
    .filter(isCandidateWorkout)
    .map((workout) => {
      const start = Date.parse(workout.startDate);
      const end = Date.parse(workout.endDate);
      const overlap = Math.max(0, Math.min(appEnd, end) - Math.max(appStart, start));
      const shorter = Math.min(appEnd - appStart, end - start);
      return { workout, start, end, overlap, ratio: shorter > 0 ? overlap / shorter : 0 };
    })
    .filter((item) => item.ratio >= 0.6 && Math.abs(item.start - appStart) <= padding)
    .sort((a, b) => b.ratio - a.ratio || b.overlap - a.overlap);

  for (const match of matches) {
    if (!(await hasHeartRate(health, match.workout))) continue;

    const { samples } = await health.readSamples({
      dataType: 'steps',
      startDate: match.workout.startDate,
      endDate: match.workout.endDate,
      limit: 10_000,
      ascending: true,
    });
    const stepsBySource = new Map<string, number>();
    for (const sample of samples) {
      if (!sample.sourceId || !isAppleSensor(sample.sourceId)) continue;
      stepsBySource.set(sample.sourceId, (stepsBySource.get(sample.sourceId) ?? 0) + sample.value);
    }
    const measuredSteps = [...stepsBySource.values()];
    const calories = match.workout.totalEnergyBurned;
    return {
      calories: Number.isFinite(calories) && (calories ?? 0) > 0 ? Math.round(calories!) : null,
      steps: measuredSteps.length ? Math.round(Math.max(...measuredSteps)) : null,
      exerciseSeconds: Math.max(0, Math.round((match.end - match.start) / 1000)),
      rankActivity: workoutToActivity(match.workout),
    };
  }

  return null;
}

/** Soma uma métrica de hoje em buckets do app Saúde, evitando duplicar fontes quando só há amostras. */
async function dailyMetric(
  health: HealthReader,
  dataType: 'calories' | 'exerciseTime' | 'distance',
  startDate: string,
  endDate: string
): Promise<number> {
  if (health.queryAggregated) {
    const { samples } = await health.queryAggregated({ dataType, startDate, endDate, bucket: 'day', aggregation: 'sum' });
    return samples.reduce((sum, sample) => sum + (Number.isFinite(sample.value) ? Math.max(0, sample.value) : 0), 0);
  }

  const { samples } = await health.readSamples({ dataType, startDate, endDate, limit: 10_000, ascending: true });
  const bySource = new Map<string, number>();
  for (const sample of samples) {
    const source = sample.sourceId ?? 'sem-fonte';
    const value = Number.isFinite(sample.value) ? Math.max(0, sample.value) : 0;
    bySource.set(source, (bySource.get(source) ?? 0) + value);
  }
  return Math.max(0, ...bySource.values());
}

async function safeDailyMetric(
  health: HealthReader,
  dataType: 'calories' | 'exerciseTime' | 'distance',
  startDate: string,
  endDate: string
): Promise<number> {
  try {
    return await dailyMetric(health, dataType, startDate, endDate);
  } catch {
    // A recusa ou indisponibilidade de uma métrica não pode interromper o envio dos treinos.
    return 0;
  }
}

/** Lê os últimos 7 dias e devolve o que vale para o rank, com um resumo do que foi lido. */
export async function collectActivities(
  health: HealthReader,
  now = new Date()
): Promise<{ activities: RankActivity[]; summary: HealthSummary }> {
  const endDate = now.toISOString();
  const startDate = new Date(now.getTime() - 7 * 86_400_000).toISOString();

  const { samples } = await health.readSamples({ dataType: 'steps', startDate, endDate, limit: 10_000, ascending: true });
  const { workouts } = await health.queryWorkouts({ startDate, endDate, limit: 200 });
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
  const [activeCaloriesKcal, exerciseMinutes, distanceMeters] = await Promise.all([
    safeDailyMetric(health, 'calories', todayStart, endDate),
    safeDailyMetric(health, 'exerciseTime', todayStart, endDate),
    safeDailyMetric(health, 'distance', todayStart, endDate),
  ]);

  const activities = walksFromSteps(samples);
  const candidates = workouts.filter(isCandidateWorkout);
  let workoutsWithHeartRate = 0;
  for (const w of candidates) {
    if (await hasHeartRate(health, w)) {
      activities.push(workoutToActivity(w));
      workoutsWithHeartRate++;
    }
  }
  return {
    activities,
    summary: {
      ...summarizeSteps(samples),
      workouts: candidates.length,
      workoutsWithHeartRate,
      activeCaloriesKcal: Math.round(activeCaloriesKcal),
      exerciseMinutes: Math.round(exerciseMinutes),
      distanceMeters: Math.round(distanceMeters),
    },
  };
}
