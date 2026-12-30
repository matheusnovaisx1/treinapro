import { describe, expect, it } from 'vitest';
import { nextDayKey, splitWorkouts, upcomingDay } from './workouts';

const keys = (s: string) => s.split('').map((key) => ({ key }));

describe('nextDayKey', () => {
  it('segue a ordem das letras', () => {
    expect(nextDayKey([])).toBe('A');
    expect(nextDayKey(keys('AB'))).toBe('C');
  });
  it('não repete a letra depois de apagar um dia do meio', () => {
    expect(nextDayKey(keys('AC'))).toBe('B');
    expect(nextDayKey(keys('BC'))).toBe('A');
  });
  it('continua com números quando as letras acabam', () => {
    expect(nextDayKey(keys('ABCDEFGHIJKLMNOPQRSTUVWXYZ'))).toBe('27');
  });
});

describe('upcomingDay', () => {
  it('segue para o próximo dia e volta ao primeiro no fim', () => {
    expect(upcomingDay(keys('ABC'), 'A')?.key).toBe('B');
    expect(upcomingDay(keys('ABC'), 'C')?.key).toBe('A');
  });
  it('começa pelo primeiro sem histórico ou se o dia foi apagado', () => {
    expect(upcomingDay(keys('ABC'), null)?.key).toBe('A');
    expect(upcomingDay(keys('BC'), 'A')?.key).toBe('B');
    expect(upcomingDay([], 'A')).toBeNull();
  });
});

describe('splitWorkouts', () => {
  const w = (id: string, is_extra: boolean, is_active = true) => ({ id, is_extra, is_active });
  it('um extra mais novo não toma o lugar da rotina', () => {
    const { routine, extras } = splitWorkouts([w('extra', true), w('rotina', false), w('velha', false, false)]);
    expect(routine?.id).toBe('rotina');
    expect(extras.map((e) => e.id)).toEqual(['extra']);
  });
  it('sem rotina, o extra é o treino principal e não aparece duas vezes', () => {
    const { routine, extras } = splitWorkouts([w('e1', true), w('e2', true)]);
    expect(routine?.id).toBe('e1');
    expect(extras.map((e) => e.id)).toEqual(['e2']);
  });
  it('sem treino ativo não há nada', () => {
    expect(splitWorkouts([w('x', false, false)])).toEqual({ routine: null, extras: [] });
  });
});
