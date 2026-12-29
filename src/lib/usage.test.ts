import { describe, expect, it } from 'vitest';
import { biggestDrop, compare, daysMeasured, shortDay } from './usage';

describe('números de uso', () => {
  it('aponta a etapa em que mais gente parou', () => {
    expect(biggestDrop([20, 18, 9, 7])).toEqual({ step: 2, lost: 9, of: 18 });
  });
  it('não aponta nada quando ninguém parou ou não há contas', () => {
    expect(biggestDrop([3, 3, 3])).toBeNull();
    expect(biggestDrop([0, 0, 0])).toBeNull();
  });
  it('compara com a semana anterior em palavras', () => {
    expect(compare([5, 2])).toBe('3 a mais que na semana anterior');
    expect(compare([1, 2])).toBe('1 a menos que na semana anterior');
    expect(compare([2, 2])).toBe('Igual à semana anterior');
  });
  it('conta os dias medidos, incluindo hoje', () => {
    expect(daysMeasured({ today: '2027-01-02', since: '2026-12-29' })).toBe(5);
    expect(daysMeasured({ today: '2027-01-02', since: null })).toBe(0);
  });
  it('escreve o dia do jeito brasileiro', () => {
    expect(shortDay('2026-12-29')).toBe('29/12');
  });
});
