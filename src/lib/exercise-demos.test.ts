import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { demoFor, EXERCISE_DEMOS, phaseAt, type Limb, type Point } from './exercise-demos';
import { STARTER_EXERCISE_NAMES } from './starter-workouts';

const seed = readFileSync('supabase/seed_exercises.sql', 'utf8');
const library = Array.from(seed.matchAll(/^\s+\('([^']+)',/gm), (m) => m[1]);
const demos = Object.entries(EXERCISE_DEMOS);

describe('demonstrações dos exercícios', () => {
  it('cobre a biblioteca pública e os treinos prontos', () => {
    expect(library).toHaveLength(62);
    expect([...library, ...STARTER_EXERCISE_NAMES].filter((name) => !demoFor(name))).toEqual([]);
    expect(demos.map(([name]) => name).filter((name) => !library.includes(name))).toEqual([]);
  });

  it('acha o exercício sem depender de acento ou maiúscula', () => {
    expect(demoFor('  agachamento SUMO ')).toBe(EXERCISE_DEMOS['Agachamento sumô']);
    expect(demoFor('Exercício do personal')).toBeUndefined();
    expect(demoFor(null)).toBeUndefined();
  });

  it.each(demos)('%s tem dicas, um cuidado e membros que alcançam o ponto de apoio', (_, demo) => {
    expect(demo.cues).toHaveLength(3);
    expect(demo.avoid).not.toBe('');
    expect(demo.poses.length).toBeGreaterThan(1);

    const reach = (from: Point, limb: Limb | undefined, max: number) => {
      if (!limb || !('to' in limb) || limb.mid || limb.to[1] === null) return;
      expect(Math.hypot(limb.to[0] - from[0], limb.to[1] - from[1])).toBeLessThanOrEqual(max + 0.6);
    };
    if (demo.view === 'side') {
      for (const p of demo.poses) {
        const r = (p.lean * Math.PI) / 180;
        const up: Point = [40 * Math.sin(r), -40 * Math.cos(r)];
        const hip: Point = p.hip ?? [p.shoulder![0] - up[0], p.shoulder![1] - up[1]];
        const shoulder: Point = p.shoulder ?? [hip[0] + up[0], hip[1] + up[1]];
        reach(shoulder, p.arm, 44);
        reach(shoulder, p.arm2, 44);
        reach(hip, p.leg, 68);
        reach(hip, p.leg2, 68);
      }
    } else {
      for (const p of demo.poses) {
        reach([13, p.hip - (demo.bent ? 14 : 36) - (p.shrug ?? 0)], p.arm, 44);
        reach([7, p.hip], p.leg, 64.6);
      }
    }
  });

  it.each(demos.filter(([, d]) => d.mode === 'loop'))('%s termina o ciclo na pose em que começou', (_, demo) => {
    expect(JSON.stringify(demo.poses.at(-1), round)).toBe(JSON.stringify(demo.poses[0], round));
  });

  it('vai até o fim do movimento e volta ao começo', () => {
    const demo = EXERCISE_DEMOS['Agachamento livre'];
    const phases = Array.from({ length: 361 }, (_, i) => phaseAt(demo, i / 100));
    expect(Math.max(...phases)).toBe(1);
    expect(phases[0]).toBe(0);
    expect(phases.at(-1)).toBeCloseTo(0, 5);
    expect(phases.every((p) => p >= 0 && p <= 1)).toBe(true);
  });
});

function round(_: string, value: unknown) {
  return typeof value === 'number' ? Math.round(value * 100) / 100 + 0 : value;
}
