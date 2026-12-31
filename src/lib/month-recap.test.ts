import { describe, expect, it } from 'vitest';
import { buildRecap, loadGains, recapToShow } from './month-recap';
import { recapCard } from './rank-card';

const log = (day: string, loads: Record<string, string> = {}) => ({
  completed_at: `${day}T15:00:00Z`,
  loads: Object.fromEntries(Object.entries(loads).map(([id, weight]) => [id, { weight }])),
});
const names = new Map([['s', 'Supino'], ['a', 'Agachamento'], ['r', 'Remada']]);
const base = { season: '2026-12-01', logs: [], measured: [], manual: [], rankMedals: [], names };

describe('loadGains', () => {
  it('compara com a maior carga de antes do mês, e não com a última', () => {
    const before = [log('2026-10-01', { s: '50' }), log('2026-11-20', { s: '40', a: '60' })];
    const during = [log('2026-12-02', { s: '45', a: '62,5' })];
    expect(loadGains(before, during, names)).toEqual([{ id: 'a', name: 'Agachamento', from: 60, to: 62.5 }]);
  });

  it('exercício novo parte da primeira carga do mês, em qualquer ordem de chegada', () => {
    const during = [log('2026-12-20', { r: '30' }), log('2026-12-02', { r: '20' })];
    expect(loadGains([], during, names)).toEqual([{ id: 'r', name: 'Remada', from: 20, to: 30 }]);
  });

  it('ignora carga vazia e exercício sem nome', () => {
    expect(loadGains([log('2026-11-01', { x: '10', s: '' })], [log('2026-12-01', { x: '20', s: '' })], names)).toEqual([]);
  });
});

describe('buildRecap', () => {
  it('separa os meses pelo dia de Brasília', () => {
    // 1h UTC de 1º de dezembro ainda é 30 de novembro em Brasília; 1h UTC de 1º de janeiro, 31 de dezembro.
    const logs = ['2026-12-01T01:00:00Z', '2027-01-01T01:00:00Z'].map((completed_at) => ({ completed_at, loads: {} }));
    const recap = buildRecap({ ...base, logs });
    expect([recap.days, recap.workouts]).toEqual([1, 1]);
  });

  it('dois treinos no mesmo dia são um dia', () => {
    const recap = buildRecap({ ...base, logs: [log('2026-12-05'), log('2026-12-05')] });
    expect([recap.days, recap.workouts]).toEqual([1, 2]);
  });

  it('só traz as conquistas que saíram no mês e as medalhas do rank dele', () => {
    const logs = [log('2026-11-02'), ...Array.from({ length: 9 }, (_, i) => log(`2026-12-${String(i * 3 + 1).padStart(2, '0')}`))];
    const rankMedals = [
      { season: '2026-12-01', kind: 'geral', place: 2 },
      { season: '2026-11-01', kind: 'regiao', place: 1 },
    ];
    const recap = buildRecap({ ...base, logs, rankMedals });
    expect(recap.medals.map((m) => m.id)).toEqual(['geral', 'total-10', 'streak-7', 'streak-3']);
  });

  it('marca o que tem treino digitado no mês', () => {
    const manual = [{ day: '2026-12-03', minutes: 30 }];
    expect(buildRecap({ ...base, manual })).toMatchObject({ days: 1, workouts: 0, manual: true });
    expect(buildRecap({ ...base, logs: [log('2026-12-05')], manual: [{ day: '2026-10-03', minutes: 30 }] }).manual).toBe(false);
  });

  it('marca a conquista que só saiu por causa de um treino digitado no mês anterior', () => {
    const logs = [log('2026-11-29'), log('2026-12-01')];
    expect(buildRecap({ ...base, logs, manual: [{ day: '2026-11-30', minutes: 30 }] }).manual).toBe(true);
  });
});

it('recapCard mostra até 3 cargas, 2 selos de tipos diferentes e a marca manual', () => {
  const logs = [
    log('2026-12-01', { s: '20', a: '20', r: '20' }),
    log('2026-12-02', { s: '30', a: '25', r: '22,5' }),
    log('2026-12-04'),
  ];
  const card = recapCard('Bia Souza', buildRecap({ ...base, logs, manual: [{ day: '2026-12-04', minutes: 30 }] }));
  expect([card.name, card.hero, card.caption, card.manual]).toEqual(['Bia', '3', 'dias de treino em dezembro', true]);
  expect(card.loads).toEqual([
    { name: 'Supino', value: '20 → 30 kg' },
    { name: 'Agachamento', value: '20 → 25 kg' },
    { name: 'Remada', value: '20 → 22,5 kg' },
  ]);
  expect(card.seals).toHaveLength(2);
  expect(card.stats[0]).toEqual({ value: '3', label: 'treinos no app' });
});

it('recapToShow lembra só na virada do mês', () => {
  const at = (d: string) => recapToShow(new Date(`${d}T15:00:00Z`));
  expect(at('2026-12-28')).toBeNull();
  expect(at('2026-12-29')).toEqual({ season: '2026-12-01', isPast: false });
  expect(at('2027-01-07')).toEqual({ season: '2026-12-01', isPast: true });
  expect(at('2027-01-08')).toBeNull();
});
