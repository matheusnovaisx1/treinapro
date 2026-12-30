import { describe, expect, it } from 'vitest';
import { copyDays, starterOptions, templateOptions } from './ready-made';
import { STARTER_EXERCISE_NAMES } from './starter-workouts';

const library = STARTER_EXERCISE_NAMES.map((name, i) => ({ id: `e${i}`, name, category: 'perna', is_public: true }));

describe('treinos prontos no montador', () => {
  it('usa os exercícios da biblioteca', () => {
    const all = starterOptions(library).flatMap((o) => o.days.flatMap((d) => d.exercises));
    expect(all.every((e) => e.exercise_id.startsWith('e') && e.category === 'perna')).toBe(true);
  });
  it('deixa de fora o que a biblioteca não tem', () => {
    const [plan] = starterOptions(library.slice(1));
    expect(plan.days.flatMap((d) => d.exercises).some((e) => e.name === library[0].name)).toBe(false);
  });
  it('conta os exercícios do modelo e copia sem repetir identificador', () => {
    const [t] = templateOptions([{ id: 't', name: 'M', days: starterOptions(library)[0].days }]);
    let n = 0;
    const copy = copyDays(t.days, () => `n${n++}`);
    expect(copy[0].exercises[0].uid).toBe('n0');
    expect(t.days[0].exercises[0].uid).not.toBe('n0');
    expect(t.detail).toContain(`${copy.flatMap((d) => d.exercises).length} exercícios`);
  });
});
