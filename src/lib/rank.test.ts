import { describe, it, expect } from 'vitest';
import { DF_MAP } from './df-map';
import { dayPoints, daysLeftInSeason, daysLeftInWeek, duelSide, formatPoints, groupMedals, heatLevel, isFriendCode, lastDays, nextRival, personalNextStep, rankMessage, referralStatus, season, seasonLabel, timeInApp, type RankRow } from './rank';

describe('dayPoints', () => {
  it('exige 20 minutos e trava em 100 pontos', () => {
    expect(dayPoints(19)).toBe(0);
    expect(dayPoints(20)).toBe(60);
    expect(dayPoints(60)).toBe(100);
    expect(dayPoints(180)).toBe(100);
  });
});

describe('season', () => {
  it('usa o mês de Brasília, não o de UTC', () => {
    expect(season(0, new Date('2026-12-01T02:00:00Z'))).toBe('2026-11-01');
    expect(season(0, new Date('2026-12-01T03:00:00Z'))).toBe('2026-12-01');
  });
  it('volta um mês, inclusive na virada do ano', () => {
    expect(season(-1, new Date('2027-01-01T12:00:00Z'))).toBe('2026-12-01');
  });
  it('escreve o mês por extenso', () => {
    expect(seasonLabel('2026-12-01')).toBe('dezembro de 2026');
  });
});

describe('heatLevel', () => {
  it('distribui da menor à maior nota', () => {
    const scores = [100, 150, 200];
    expect(heatLevel(100, scores)).toBe(1);
    expect(heatLevel(150, scores)).toBe(3);
    expect(heatLevel(200, scores)).toBe(5);
  });
  it('não colore região sem nota e aceita uma região só', () => {
    expect(heatLevel(null, [100])).toBeNull();
    expect(heatLevel(100, [100])).toBe(5);
  });
});

describe('daysLeftInSeason', () => {
  it('conta hoje e usa o fuso de Brasília', () => {
    expect(daysLeftInSeason(new Date('2026-12-29T15:00:00Z'))).toBe(3);
    // 1h UTC do dia 1º ainda é 31 de dezembro em Brasília
    expect(daysLeftInSeason(new Date('2027-01-01T01:00:00Z'))).toBe(1);
  });
});

const row = (place: number, points: number, is_me = false): RankRow => ({
  n: place, total: 99, display_name: `P${place}`, points, place, is_me, active_days: 1, minutes: 1, in_prize: false, manual: false,
});

describe('lastDays', () => {
  it('começa em hoje no fuso de Brasília e volta 7 dias', () => {
    const days = lastDays(new Date('2027-01-02T01:00:00Z'));
    expect(days.map((d) => d.value)).toEqual(['2027-01-01', '2026-12-31', '2026-12-30', '2026-12-29', '2026-12-28', '2026-12-27', '2026-12-26']);
    expect(days.slice(0, 3).map((d) => d.label)).toEqual(['Hoje', 'Ontem', 'quarta-feira, 30/12']);
  });
});

describe('nextRival', () => {
  it('dá quantos pontos faltam para passar quem está logo acima', () => {
    expect(nextRival([row(1, 300), row(2, 200), row(3, 150, true)])).toEqual({ name: 'P2', gap: 51 });
  });

  it('acha quem passar mesmo longe do topo', () => {
    expect(nextRival([row(1, 300), row(79, 12), row(80, 10, true)])).toEqual({ name: 'P79', gap: 3 });
  });

  it('não responde para quem lidera ou não participa', () => {
    expect(nextRival([row(1, 300, true), row(2, 200)])).toBeNull();
    expect(nextRival([row(1, 300)])).toBeNull();
  });
});

describe('duelo da semana', () => {
  it('conta os dias até domingo no fuso de Brasília', () => {
    expect(daysLeftInWeek(new Date('2026-12-28T12:00:00Z'))).toBe(7); // segunda
    expect(daysLeftInWeek(new Date('2027-01-03T12:00:00Z'))).toBe(1); // domingo
    expect(daysLeftInWeek(new Date('2027-01-04T02:00:00Z'))).toBe(1); // ainda domingo em Brasília
  });

  it('usa o nome da região ou o do time', () => {
    const duel = { duel: 0, side_1: [9], side_2: [1, 2], score_1: null, score_2: null, winner: null, closed: false, my_side: null };
    const names = new Map([[9, 'Ceilândia']]);
    expect([duelSide(duel, 1, names), duelSide(duel, 2, names)]).toEqual(['Ceilândia', 'Time Raio']);
  });
});

describe('rankMessage', () => {
  it('fala com quem lidera, persegue ou ainda não pontuou', () => {
    expect(rankMessage([row(1, 300, true)])).toMatch('liderança');
    expect(rankMessage([row(1, 300), row(2, 300, true)])).toBeNull();
    expect(rankMessage([row(1, 300), row(2, 299, true)])).toBe('Faltam 2 pontos para passar P1.');
    expect(rankMessage([row(1, 300)])).toMatch('Treine 20 minutos');
    expect(rankMessage([row(1, 300), row(2, 299, true)], true)).toBeNull();
  });
});

describe('isFriendCode', () => {
  it('só aceita o formato gerado pelo banco', () => {
    expect(isFriendCode('0a1b2c3d4e5f')).toBe(true);
    for (const bad of ['', '0a1b2c3d4e5', '0A1B2C3D4E5F', '0a1b2c3d4e5f/', undefined, ['0a1b2c3d4e5f']]) {
      expect(isFriendCode(bad)).toBe(false);
    }
  });
});

describe('DF_MAP', () => {
  it('tem as 35 regiões', () => {
    expect(Object.keys(DF_MAP).map(Number)).toEqual(Array.from({ length: 35 }, (_, i) => i + 1));
  });
});

describe('formatPoints', () => {
  it('separa os milhares', () => {
    expect([0, 950, 1318, 12000].map(formatPoints)).toEqual(['0', '950', '1.318', '12.000']);
  });
});

describe('personalNextStep', () => {
  it('diz só o próximo passo que falta', () => {
    expect(personalNextStep({ students: 1, joined: 1, counting: 1 })).toMatch('Faltam 2 alunos na sua turma');
    expect(personalNextStep({ students: 5, joined: 2, counting: 0 })).toMatch('Falta 1 aluno entrar no rank');
    expect(personalNextStep({ students: 5, joined: 4, counting: 2 })).toMatch('Falta 1 aluno completar 3 dias');
    expect(personalNextStep({ students: 3, joined: 3, counting: 3 })).toBeNull();
  });
});

describe('perfil do rank', () => {
  const now = new Date('2026-12-30T12:00:00Z');
  it('diz há quanto tempo a pessoa usa o app', () => {
    expect(timeInApp('2026-12-01', now)).toEqual({ value: 'Novo', unit: 'neste mês' });
    expect(timeInApp('2026-11-01', now)).toEqual({ value: '1', unit: 'mês' });
    expect(timeInApp('2026-01-01', now)).toEqual({ value: '11', unit: 'meses' });
    expect(timeInApp('2025-12-01', now)).toEqual({ value: '1', unit: 'ano' });
    expect(timeInApp('2024-06-01', now)).toEqual({ value: '2', unit: 'anos' });
  });
  it('junta as medalhas do mesmo tipo e esconde os tipos sem medalha', () => {
    const groups = groupMedals([
      { season: '2026-12-01', kind: 'constancia', place: 1 },
      { season: '2026-11-01', kind: 'constancia', place: 1 },
      { season: '2026-11-01', kind: 'geral', place: 2 },
    ]);
    expect(groups.map((g) => [g.kind, g.items.length])).toEqual([['geral', 1], ['constancia', 2]]);
  });
});

it('referralStatus conta quem treinou e quem está começando', () => {
  expect(referralStatus({ waiting: 0, trained: 0 })).toBeNull();
  expect(referralStatus({ waiting: 1, trained: 0 })).toBe('1 criou a conta e está começando.');
  expect(referralStatus({ waiting: 2, trained: 1 })).toBe('1 amigo já treina com você no app e 2 criaram a conta e estão começando.');
});
