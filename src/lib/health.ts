// Transforma o que o app Saúde do iPhone registrou em atividades do rank.
// Regra: só entra o que um sensor mediu. Nada de cronômetro nem de digitação.

export type HealthSample = { value: number; startDate: string; endDate: string; sourceId?: string };
export type HealthWorkout = {
  workoutType: string;
  startDate: string;
  endDate: string;
  sourceId?: string;
  metadata?: Record<string, string>;
};
export type RankActivity = { kind: 'musculacao' | 'aerobico'; start: string; end: string };

/** Passos por minuto de uma caminhada em ritmo de exercício. */
export const MIN_CADENCE = 100;
/** Caminhadas mais curtas são deslocamento do dia a dia, não treino. */
export const MIN_WALK_MINUTES = 10;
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

/** Caminhadas e corridas percebidas pelo aparelho, a partir das amostras de passos. */
export function walksFromSteps(samples: HealthSample[]): RankActivity[] {
  const brisk = samples
    .filter((s) => isAppleSensor(s.sourceId))
    .map((s) => ({ start: Date.parse(s.startDate), end: Date.parse(s.endDate), steps: s.value }))
    .filter((s) => s.end > s.start && s.steps / ((s.end - s.start) / 60_000) >= MIN_CADENCE)
    .sort((a, b) => a.start - b.start);

  const bouts: { start: number; end: number }[] = [];
  for (const s of brisk) {
    const last = bouts[bouts.length - 1];
    if (last && s.start - last.end <= MAX_GAP_MS) last.end = Math.max(last.end, s.end);
    else bouts.push({ start: s.start, end: s.end });
  }

  return bouts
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
    dataType: 'steps' | 'heartRate';
    startDate: string;
    endDate: string;
    limit: number;
    ascending?: boolean;
  }): Promise<{ samples: HealthSample[] }>;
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

/** Lê os últimos 7 dias e devolve o que vale para o rank. */
export async function collectActivities(health: HealthReader, now = new Date()): Promise<RankActivity[]> {
  const endDate = now.toISOString();
  const startDate = new Date(now.getTime() - 7 * 86_400_000).toISOString();

  const { samples } = await health.readSamples({ dataType: 'steps', startDate, endDate, limit: 10_000, ascending: true });
  const { workouts } = await health.queryWorkouts({ startDate, endDate, limit: 200 });

  const activities = walksFromSteps(samples);
  for (const w of workouts.filter(isCandidateWorkout)) {
    if (await hasHeartRate(health, w)) activities.push(workoutToActivity(w));
  }
  return activities;
}
