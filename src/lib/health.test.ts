import { describe, it, expect } from 'vitest';
import { collectActivities, summarizeSteps, walksFromSteps, type HealthSample, type HealthWorkout } from './health';

const PHONE = 'com.apple.health.1234-ABCD';
const at = (min: number) => new Date(Date.UTC(2026, 11, 20, 10, min)).toISOString();
const steps = (from: number, to: number, perMinute: number, sourceId = PHONE): HealthSample => ({
  startDate: at(from),
  endDate: at(to),
  value: (to - from) * perMinute,
  sourceId,
});

describe('walksFromSteps', () => {
  it('junta trechos seguidos de caminhada rápida', () => {
    expect(walksFromSteps([steps(0, 8, 110), steps(9, 25, 120)])).toEqual([{ kind: 'aerobico', start: at(0), end: at(25) }]);
  });
  it('ignora passo lento, caminhada curta e passos digitados', () => {
    expect(walksFromSteps([steps(0, 30, 60)])).toEqual([]);
    expect(walksFromSteps([steps(0, 9, 120)])).toEqual([]);
    expect(walksFromSteps([steps(0, 30, 120, 'com.apple.Health')])).toEqual([]);
    expect(walksFromSteps([steps(0, 30, 120, 'com.outro.app')])).toEqual([]);
  });
  it('não junta caminhadas separadas', () => {
    expect(walksFromSteps([steps(0, 12, 110), steps(20, 32, 110)])).toHaveLength(2);
  });
});

describe('summarizeSteps', () => {
  it('mostra a caminhada mais longa, mesmo lenta, e ignora passos digitados', () => {
    expect(summarizeSteps([steps(0, 12, 110), steps(20, 45, 80), steps(50, 90, 120, 'com.apple.Health'), steps(20, 45, 80, 'com.apple.health.relogio')])).toEqual({
      steps: 3320,
      longestWalk: { minutes: 25, cadence: 80 },
    });
    expect(summarizeSteps([])).toEqual({ steps: 0, longestWalk: null });
  });
});

describe('collectActivities', () => {
  const workout = (extra: Partial<HealthWorkout> = {}): HealthWorkout => ({
    workoutType: 'traditionalStrengthTraining',
    startDate: at(0),
    endDate: at(40),
    sourceId: PHONE,
    ...extra,
  });
  const reader = (workouts: HealthWorkout[], heartMinutes: number[], heartSource = PHONE) => ({
    queryWorkouts: async () => ({ workouts }),
    readSamples: async (o: { dataType: string; startDate: string; endDate: string }) => ({
      samples:
        o.dataType === 'steps'
          ? []
          : heartMinutes
              .map((m) => ({ value: 120, startDate: at(m), endDate: at(m), sourceId: heartSource }))
              .filter((s) => s.startDate >= o.startDate && s.startDate < o.endDate),
    }),
  });

  it('aceita treino com batimentos do começo ao fim', async () => {
    expect((await collectActivities(reader([workout()], [5, 30]))).activities).toEqual([{ kind: 'musculacao', start: at(0), end: at(40) }]);
    expect((await collectActivities(reader([workout({ workoutType: 'cycling' })], [5, 30]))).activities).toMatchObject([{ kind: 'aerobico' }]);
  });
  it('recusa cronômetro sem relógio, treino digitado e batimento digitado', async () => {
    expect((await collectActivities(reader([workout()], []))).activities).toEqual([]);
    expect((await collectActivities(reader([workout()], [5]))).activities).toEqual([]);
    expect((await collectActivities(reader([workout({ metadata: { HKWasUserEntered: '1' } })], [5, 30]))).activities).toEqual([]);
    expect((await collectActivities(reader([workout()], [5, 30], 'com.apple.Health'))).activities).toEqual([]);
  });
});
