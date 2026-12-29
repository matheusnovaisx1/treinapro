import { describe, expect, it } from 'vitest';
import { goalPercent, groupError, groupMessage } from './groups';

describe('goalPercent', () => {
  it('só chega a 100 com a meta batida', () => {
    expect(goalPercent(0, 12)).toBe(0);
    expect(goalPercent(299, 300)).toBe(99);
    expect(goalPercent(12, 12)).toBe(100);
    expect(goalPercent(15, 12)).toBe(100);
    expect(goalPercent(0, 0)).toBe(0);
  });
});

describe('groupMessage', () => {
  const g = { my_days: 1, my_goal: 3, team_days: 5, team_goal: 12 };
  it('diz primeiro o que falta para a pessoa', () => {
    expect(groupMessage(g, 4)).toBe('Faltam 2 treinos para você fazer sua parte.');
    expect(groupMessage({ ...g, my_days: 2 }, 1)).toBe('Falta 1 treino para você fazer sua parte. Hoje é o último dia!');
  });
  it('depois, o que falta para o grupo', () => {
    expect(groupMessage({ ...g, my_days: 3 }, 4)).toBe('Sua parte está feita. Faltam 7 treinos para o grupo.');
    expect(groupMessage({ ...g, my_days: 4, team_days: 11 }, 4)).toBe('Sua parte está feita. Falta 1 treino para o grupo.');
  });
  it('comemora a meta mesmo que a pessoa não tenha feito a parte dela', () => {
    expect(groupMessage({ ...g, team_days: 12 }, 4)).toMatch(/^Meta batida/);
  });
});

describe('groupError', () => {
  it('traduz os erros do banco e tem um texto para os outros', () => {
    expect(groupError('GROUP_FULL: limite de 100 pessoas')).toContain('100 pessoas');
    expect(groupError('fetch failed')).toBe('Não deu certo. Tente de novo.');
  });
});
