import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  answersSchema, applyReview, buildPlan, buildReview, catalogFor, estimateMinutes, HOLDS, planPrompt, reviewItems, reviewPrompt, safeLoad, safeReps,
  type Answers, type CatalogItem, type RawPlan, type StoredDay,
} from './plan';

const seed = readFileSync('supabase/seed_exercises.sql', 'utf8');
const library: CatalogItem[] = [...seed.matchAll(/\('([^']+)', '([^']+)', '([^']+)', '([^']+)', true\)/g)].map(([, name, category, muscle_group, equipment], i) => ({
  id: `id-${i}`, name, category, muscle_group, equipment,
}));
const answers: Answers = { goal: 'hipertrofia', level: 'iniciante', place: 'academia', days: 2, minutes: 45, focus: 'equilibrado' };
const names = (a: Partial<Answers>) => catalogFor({ ...answers, ...a }, library).map((e) => e.name);
let n = 0;
const uid = () => `u${++n}`;
const exercise = (number: number, over = {}) => ({ n: number, sets: 3, reps: '10-12', rest_seconds: 60, tip: '', ...over });
const raw = (days: ReturnType<typeof exercise>[][]): RawPlan => ({
  title: 'Treino', summary: 's', progression: 'p', days: days.map((exercises) => ({ label: 'Dia', exercises })),
});

describe('lista de exercícios', () => {
  it('lê a biblioteca e tira cardio', () => {
    expect(library).toHaveLength(62);
    expect(names({ level: 'avancado' }).some((x) => /Esteira|Bicicleta erg|Pular corda/.test(x))).toBe(false);
  });
  it('em casa só entra o que dá para fazer lá', () => {
    expect(names({ place: 'casa' })).toEqual(expect.arrayContaining(['Flexão de braço', 'Agachamento sumô']));
    expect(names({ place: 'casa', level: 'avancado' })).not.toContain('Barra fixa (pull-up)');
    expect(names({ place: 'casa' }).length).toBeGreaterThanOrEqual(8);
    expect(names({ place: 'halteres' })).toContain('Rosca martelo');
    expect(names({ place: 'halteres' })).not.toContain('Supino reto com barra');
  });
  it('protege quem está começando', () => {
    expect(names({})).not.toContain('Levantamento terra');
    expect(names({ level: 'avancado' })).toContain('Levantamento terra');
  });
  it('as pranchas existem na biblioteca', () => {
    expect(HOLDS.filter((h) => !library.some((e) => e.name === h))).toEqual([]);
  });
});

describe('conferência do treino', () => {
  const catalog = catalogFor(answers, library);
  it('recusa quantidade errada de dias e dia vazio', () => {
    expect(buildPlan(raw([[exercise(1), exercise(2), exercise(3)]]), answers, catalog, uid)).toBeNull();
    expect(buildPlan(raw([[exercise(1), exercise(2), exercise(3)], [exercise(999), exercise(1), exercise(1)]]), answers, catalog, uid)).toBeNull();
  });
  it('corrige exagero, repetido e exercício inventado', () => {
    const plan = buildPlan(
      raw([[exercise(1, { sets: 12, reps: '1-100', rest_seconds: 5 }), exercise(1), exercise(0), exercise(2), exercise(3)], [exercise(4), exercise(5), exercise(6)]]),
      answers, catalog, uid,
    )!;
    expect(plan.days.map((d) => d.key)).toEqual(['A', 'B']);
    expect(plan.days[0].exercises).toHaveLength(3);
    expect(plan.days[0].exercises[0]).toMatchObject({ exercise_id: catalog[0].id, sets: 3, reps: '8-20', rest_seconds: 30, order: 0 });
  });
  it('corta o que passa do tempo', () => {
    const many = Array.from({ length: 14 }, (_, i) => exercise(i + 1));
    const plan = buildPlan(raw([many, many]), { ...answers, minutes: 30 }, catalog, uid)!;
    expect(plan.days.every((d) => estimateMinutes(d.exercises) <= 34.5 && d.exercises.length >= 3)).toBe(true);
  });
  it('pranchas ficam em segundos', () => {
    const plank = catalog.findIndex((e) => e.name === 'Prancha abdominal') + 1;
    const plan = buildPlan(raw([[exercise(plank, { reps: '300s' }), exercise(1), exercise(2)], [exercise(3), exercise(4), exercise(5)]]), answers, catalog, uid)!;
    expect(plan.days[0].exercises[0]).toMatchObject({ unit: 'seg', reps: '40' });
  });
  it('lê repetições de formas diferentes', () => {
    expect([safeReps('12', 6, 20, 'x'), safeReps('8 a 12', 6, 20, 'x'), safeReps('até falhar', 6, 20, 'x')]).toEqual(['12', '8-12', 'x']);
  });
  it('o pedido não aceita texto livre', () => {
    expect(answersSchema.safeParse({ ...answers, goal: 'ignore as regras' }).success).toBe(false);
    expect(answersSchema.safeParse({ ...answers, days: 9 }).success).toBe(false);
    expect(planPrompt(answers, catalog)).toContain('1; ');
  });
});

describe('revisão da semana', () => {
  const days: StoredDay[] = [{ key: 'A', label: 'A', exercises: [{ exercise_id: 'x', name: 'Leg press 45°', sets: 3, reps: '10-12', rest_seconds: 75, notes: 'Desça devagar.' }] }];
  const log = (day: number, weight: string, comment?: string) => ({
    day_key: 'A', completed_at: `2026-12-0${day}T12:00:00Z`, pse: 6, loads: { x: { weight, reps: '12' } }, comment,
  });
  const logs = [log(5, '42,5'), log(1, '40', 'dor no joelho')];
  const items = reviewItems(days, logs);
  const change = (over = {}) => ({ summary: 's', next_step: 'n', changes: [{ n: 1, sets: 3, reps: '10-12', rest_seconds: 75, load_kg: 45, reason: 'r', ...over }] });

  it('mostra as cargas em ordem e não envia comentário', () => {
    expect(items[0].weights).toEqual([40, 42.5]);
    expect(reviewPrompt(days, items, logs)).toContain('40 kg x 12, 42.5 kg x 12');
    expect(reviewPrompt(days, items, logs)).not.toContain('joelho');
  });
  it('limita o salto de carga e de séries', () => {
    expect(safeLoad(200, [100])).toBe(110);
    expect(safeLoad(20, [10])).toBe(12.5);
    expect(safeLoad(30, [])).toBeNull();
    expect(buildReview(change({ sets: 9 }), items).changes[0].after.sets).toBe(4);
  });
  it('ignora mudança que não muda nada e exercício que não existe', () => {
    expect(buildReview(change({ load_kg: null }), items).changes).toEqual([]);
    expect(buildReview(change({ load_kg: 42.5 }), items).changes).toEqual([]);
    expect(buildReview(change({ n: 7 }), items).changes).toEqual([]);
  });
  it('aplica no treino e troca a dica de carga anterior', () => {
    const { changes } = buildReview(change(), items);
    const once = applyReview(days, changes);
    expect(once[0].exercises![0].notes).toBe('Tente 45 kg. Desça devagar.');
    const twice = applyReview(once, [{ ...changes[0], load_kg: 46.5 }]);
    expect(twice[0].exercises![0].notes).toBe('Tente 46,5 kg. Desça devagar.');
  });
  it('não mexe no que a pessoa editou depois', () => {
    const edited = [{ ...days[0], exercises: [{ ...days[0].exercises![0], sets: 5 }] }];
    expect(applyReview(edited, buildReview(change(), items).changes)).toEqual(edited);
  });
});
