import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/supabase/database.types';

const DAY_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** Primeira letra livre. Contar os dias repetia a letra depois de apagar um dia do meio. */
export function nextDayKey(days: { key: string }[]): string {
  const used = new Set(days.map((d) => d.key));
  for (const letter of DAY_LETTERS) if (!used.has(letter)) return letter;
  let n = days.length + 1;
  while (used.has(String(n))) n++;
  return String(n);
}

type Listed = { is_active: boolean; is_extra: boolean };

/**
 * Separa a rotina do aluno dos treinos extras. Recebe os treinos do mais novo para o
 * mais antigo. Um extra só vira o treino principal quando não há rotina.
 */
export function splitWorkouts<T extends Listed>(workouts: T[]): { routine: T | null; extras: T[] } {
  const active = workouts.filter((w) => w.is_active);
  const routine = active.find((w) => !w.is_extra) ?? active[0] ?? null;
  return { routine, extras: active.filter((w) => w.is_extra && w !== routine) };
}

/** Encerra a rotina anterior quando uma nova entra. Os extras continuam valendo. */
export function endOtherRoutines(supabase: SupabaseClient<Database>, studentIds: string[], keepIds: string[]) {
  return supabase
    .from('workouts')
    .update({ is_active: false })
    .in('student_id', studentIds)
    .eq('is_extra', false)
    .eq('is_active', true)
    .not('id', 'in', `(${keepIds.join(',')})`);
}

/** O dia seguinte ao último feito, voltando ao primeiro no fim da rotina. */
export function upcomingDay<T extends { key: string }>(days: T[], lastKey: string | null | undefined): T | null {
  return days[(days.findIndex((d) => d.key === lastKey) + 1) % (days.length || 1)] ?? null;
}
