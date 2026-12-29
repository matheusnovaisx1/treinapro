import { describe, expect, it } from 'vitest';
import { pickReminder } from './reminders';
import { computeStreak } from './streak';

const MONDAY = '2026-12-28';
const TUESDAY = '2026-12-29';
const at = (today: string, ...daysAgo: number[]) =>
  computeStreak(daysAgo.map((n) => new Date(Date.parse(`${today}T00:00:00Z`) - n * 86_400_000).toISOString().slice(0, 10)), today);
const challenge = { name: 'Verão', gap: 2 };

describe('pickReminder', () => {
  it('avisa no último dia da sequência, com o número de dias', () => {
    expect(pickReminder(at(TUESDAY, 3, 4, 5), undefined, TUESDAY)?.title).toContain('3 dias acaba hoje');
  });

  it('não fala em sequência de um dia só', () => {
    expect(pickReminder(at(TUESDAY, 3), undefined, TUESDAY)?.title).not.toContain('sequência');
  });

  it('respeita treino feito e descanso sem risco, também na segunda', () => {
    for (const day of [MONDAY, TUESDAY]) {
      for (const ago of [0, 1, 2]) expect(pickReminder(at(day, ago), undefined, day)).toBeNull();
    }
  });

  it('a sequência vem antes do desafio', () => {
    expect(pickReminder(at(TUESDAY, 3, 4), challenge, TUESDAY)?.url).toBe('/aluno/dashboard');
    expect(pickReminder(at(TUESDAY, 1), challenge, TUESDAY)?.body).toBe('Faltam 2 treinos para assumir o 1º lugar em "Verão".');
  });

  it('não chama para o desafio quem treinou 6 dias sem folga', () => {
    expect(pickReminder(at(TUESDAY, 1, 2, 3, 4, 5, 6), challenge, TUESDAY)).toBeNull();
  });

  it('quem está parado recebe só na segunda', () => {
    expect(pickReminder(at(MONDAY, 9, 10), undefined, MONDAY)?.title).toContain('Semana nova');
    expect(pickReminder(at(TUESDAY, 9, 10), undefined, TUESDAY)).toBeNull();
    expect(pickReminder(at(MONDAY), undefined, MONDAY)).not.toBeNull();
  });
});
