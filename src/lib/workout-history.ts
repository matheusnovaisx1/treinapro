type Loads = Record<string, { weight?: string; reps?: string }> | null;
type WorkoutRow = { id: string; days: unknown };

const daysOf = (w: WorkoutRow) => (w.days as { key: string; label: string; exercises?: { exercise_id?: string; name?: string }[] }[] | null) ?? [];

/** Nome de cada exercício que já passou pelos treinos da pessoa. */
export function exerciseNames(workouts: WorkoutRow[]): Map<string, string> {
  const names = new Map<string, string>();
  for (const w of workouts) for (const d of daysOf(w)) for (const e of d.exercises ?? []) if (e.exercise_id && e.name) names.set(e.exercise_id, e.name);
  return names;
}

/** Nome do dia feito ("treino:dia"), para o histórico não ser só uma lista de datas. */
export const dayLabels = (workouts: WorkoutRow[]) =>
  new Map(workouts.flatMap((w) => daysOf(w).map((d) => [`${w.id}:${d.key}`, d.label] as const)));

/** Maior peso já registrado em cada exercício, do maior para o menor. */
export function loadRecords(logs: { loads: unknown }[], names: Map<string, string>) {
  const best = new Map<string, number>();
  for (const log of logs) {
    for (const [id, v] of Object.entries((log.loads as Loads) ?? {})) {
      const weight = parseFloat(String(v?.weight ?? '').replace(',', '.'));
      if (weight > 0) best.set(id, Math.max(best.get(id) ?? 0, weight));
    }
  }
  return [...best].map(([id, weight]) => ({ id, name: names.get(id) ?? 'Exercício', weight })).sort((a, b) => b.weight - a.weight);
}
