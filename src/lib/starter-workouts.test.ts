import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildStarterDays, STARTER_EXERCISE_NAMES, STARTER_PLANS } from './starter-workouts';

const counter = () => {
  let n = 0;
  return () => `id-${++n}`;
};

describe('treinos prontos', () => {
  it('só usam exercícios que existem na biblioteca', () => {
    const seed = readFileSync('supabase/seed_exercises.sql', 'utf8');
    expect(STARTER_EXERCISE_NAMES.filter((name) => !seed.includes(`('${name}'`))).toEqual([]);
  });

  it('usam o id da biblioteca e preservam a ordem', () => {
    const [day] = buildStarterDays(STARTER_PLANS[0], { 'Agachamento sumô': 'lib-1' }, counter());
    expect(day.exercises[0]).toMatchObject({ exercise_id: 'lib-1', order: 0, sets: 3 });
    expect(new Set(day.exercises.map((e) => e.uid)).size).toBe(day.exercises.length);
  });

  it('repetem o mesmo id quando o exercício não está na biblioteca', () => {
    const plan = { ...STARTER_PLANS[0], days: [STARTER_PLANS[0].days[0], STARTER_PLANS[0].days[0]] };
    const [a, b] = buildStarterDays(plan, {}, counter());
    expect(a.exercises[0].exercise_id).toBe(b.exercises[0].exercise_id);
  });
});
