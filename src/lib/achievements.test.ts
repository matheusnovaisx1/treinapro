import { describe, it, expect } from 'vitest';
import { computeAchievements, nextAchievement } from './achievements';

describe('computeAchievements', () => {
  it('returns nothing when streak and total are both below the first milestone', () => {
    expect(computeAchievements(0, 0)).toEqual([]);
  });

  it('gives a medal for the very first workout', () => {
    expect(computeAchievements(1, 1).map((a) => a.id)).toEqual(['total-1']);
  });

  it('unlocks the first streak milestone at 3 days', () => {
    const result = computeAchievements(3, 0);
    expect(result.map((a) => a.id)).toContain('streak-3');
  });

  it('unlocks multiple streak milestones at once when the streak is high', () => {
    const result = computeAchievements(30, 0);
    expect(result.map((a) => a.id)).toEqual(expect.arrayContaining(['streak-3', 'streak-7', 'streak-14', 'streak-30']));
    expect(result.map((a) => a.id)).not.toContain('streak-100');
  });

  it('unlocks total-workout milestones independently of streak', () => {
    const result = computeAchievements(0, 25);
    expect(result.map((a) => a.id)).toEqual(expect.arrayContaining(['total-10', 'total-25']));
  });

  it('combines streak and total milestones', () => {
    const result = computeAchievements(7, 10);
    expect(result.map((a) => a.id)).toEqual(expect.arrayContaining(['streak-3', 'streak-7', 'total-10']));
  });

  it('unlocks record milestones from the number of load records', () => {
    const result = computeAchievements(0, 0, 5);
    expect(result.map((a) => a.id)).toEqual(expect.arrayContaining(['record-1', 'record-5']));
    expect(result.map((a) => a.id)).not.toContain('record-10');
  });
});

describe('nextAchievement', () => {
  it('suggests the closest upcoming milestone', () => {
    // recordsCount alto para isolar a comparação streak vs total
    const result = nextAchievement(1, 8, 25);
    // faltam 2 dias de streak (pro milestone de 3) vs faltam 2 treinos (pro milestone de 10)
    expect(result?.remaining).toBe(2);
  });

  it('returns null when every milestone has been reached', () => {
    expect(nextAchievement(1000, 1000, 100)).toBeNull();
  });

  it('suggests the first record when none were set yet and it is closest', () => {
    const result = nextAchievement(1000, 1000, 0);
    expect(result?.label).toBe('Primeiro recorde de carga');
  });

  it('picks streak over total when streak is closer', () => {
    const result = nextAchievement(2, 0);
    expect(result?.label).toBe('3 dias em sequência');
  });

  it('counts what is left from the current streak, not from the best one', () => {
    expect(nextAchievement(5, 1000, 100, 1)).toMatchObject({ id: 'streak-7', remaining: 6 });
  });
});
