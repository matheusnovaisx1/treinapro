import type { WorkoutDay } from '@/components/personal/workout-day-editor';
import { buildStarterDays, STARTER_PLANS } from '@/lib/starter-workouts';

export type ReadyMade = { id: string; name: string; detail: string; mine: boolean; days: WorkoutDay[] };

type LibraryRow = { id: string; name: string; category: string | null; is_public: boolean };

/** Treinos prontos do app no formato do montador. */
export function starterOptions(library: LibraryRow[]): ReadyMade[] {
  const byName = new Map(library.filter((e) => e.is_public).map((e) => [e.name, e]));
  const idByName = Object.fromEntries(Array.from(byName, ([name, e]) => [name, e.id]));
  return STARTER_PLANS.map((plan) => ({
    id: plan.id,
    name: plan.name,
    detail: plan.audience,
    mine: false,
    // Exercício fora da biblioteca não pode ser trocado nem mostrar vídeo: fica de fora.
    days: buildStarterDays(plan, idByName, () => crypto.randomUUID()).map((d) => ({
      ...d,
      exercises: d.exercises.filter((e) => byName.has(e.name)).map((e) => ({ ...e, category: byName.get(e.name)!.category })),
    })),
  }));
}

/** Modelos do próprio personal. */
export function templateOptions(templates: { id: string; name: string; days: unknown }[]): ReadyMade[] {
  return templates.map((t) => {
    const days = (t.days as WorkoutDay[] | null) ?? [];
    const count = days.reduce((sum, d) => sum + (d.exercises?.length ?? 0), 0);
    return { id: t.id, name: t.name, detail: `Seu modelo, ${count} exercício${count === 1 ? '' : 's'}`, mine: true, days };
  });
}

/** Cópia com identificadores novos, para editar sem mexer na original. */
export function copyDays(days: WorkoutDay[], newId: () => string): WorkoutDay[] {
  return days.map((d) => ({ ...d, exercises: d.exercises.map((e) => ({ ...e, uid: newId() })) }));
}
