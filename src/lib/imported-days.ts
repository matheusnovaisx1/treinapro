import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/supabase/database.types';
import type { DayExercise } from '@/components/personal/sortable-exercise-item';
import type { ExerciseRow } from '@/components/personal/exercise-grid';
import type { WorkoutDay } from '@/components/personal/workout-day-editor';
import { normalizeText } from '@/lib/utils';
import { nextDayKey } from '@/lib/workouts';
import { guessCategory, matchExercise, type ImportedDay } from '@/lib/workout-import';

export const DEFAULT_REST = 60;

/** Treinos lidos do arquivo no formato do montador. Sem par na biblioteca, `exercise_id` fica vazio. */
export function toWorkoutDays(days: ImportedDay[], library: ExerciseRow[], uid: () => string): WorkoutDay[] {
  const result: WorkoutDay[] = [];
  for (const day of days) {
    // O peso anotado é guardado por exercício: dois do mesmo dia não podem dividir o mesmo.
    const used = new Map<string, string>();
    const exercises = day.exercises.map((e): DayExercise => {
      let found = matchExercise(e.name, library);
      const fileName = normalizeText(e.name);
      if (found && (used.get(found.id) ?? fileName) !== fileName) found = null;
      if (found) used.set(found.id, fileName);
      return {
        uid: uid(),
        exercise_id: found?.id ?? '',
        name: found?.name ?? e.name,
        category: found ? found.category : guessCategory(e.name, day.label),
        sets: e.sets,
        reps: e.reps,
        rest_seconds: e.rest_seconds ?? DEFAULT_REST,
        notes: e.notes,
        ...(e.unit ? { unit: e.unit } : {}),
        ...(found && normalizeText(found.name) !== fileName ? { file_name: e.name } : {}),
      };
    });
    result.push({ key: nextDayKey(result), label: day.label, exercises });
  }
  return result;
}

/** Cria na lista da pessoa os exercícios que a biblioteca não tinha e devolve os treinos ligados a eles. */
export async function createMissingExercises(supabase: SupabaseClient<Database>, userId: string, days: WorkoutDay[]) {
  const missing = new Map<string, DayExercise>();
  for (const e of days.flatMap((d) => d.exercises)) {
    if (!e.exercise_id && !missing.has(normalizeText(e.name))) missing.set(normalizeText(e.name), e);
  }
  if (!missing.size) return { days, error: null };

  const { data, error } = await supabase
    .from('exercises')
    .insert([...missing.values()].map((e) => ({ name: e.name.trim(), category: e.category ?? null, is_public: false, created_by: userId })))
    .select('id, name');
  if (error) return { days, error };

  const ids = new Map(data.map((row) => [normalizeText(row.name), row.id]));
  return {
    days: days.map((d) => ({
      ...d,
      exercises: d.exercises.map((e) => (e.exercise_id ? e : { ...e, name: e.name.trim(), exercise_id: ids.get(normalizeText(e.name)) ?? '' })),
    })),
    error: null,
  };
}
