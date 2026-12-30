import { describe, expect, it } from 'vitest';
import { medalCard, positionCard, shortName, twoLines } from './rank-card';
import type { RankRow } from './rank';

const row = (place: number): RankRow => ({
  n: place, total: 500, display_name: 'Bia', points: 1318, active_days: 1, minutes: 640, place, is_me: true, in_prize: false, manual: false,
});
const base = { name: 'Bia', region: 'Ceilândia', season: '2026-12-01', medals: [] };

describe('positionCard', () => {
  it('mostra a posição no DF entre os 10 primeiros', () => {
    const card = positionCard({ ...base, mine: row(7), regionPlace: 1 });
    expect([card.hero, card.caption, card.seals]).toEqual(['7º', 'lugar no rank do DF', []]);
    expect(card.stats.map((s) => `${s.value} ${s.label}`)).toEqual(['1.318 pontos', '1 dia', '640 minutos']);
  });

  it('troca pela região quando ela rende posição melhor', () => {
    const card = positionCard({ ...base, mine: row(42), regionPlace: 3 });
    expect([card.hero, card.caption]).toEqual(['3º', 'lugar em Ceilândia']);
  });

  it('fica no DF quando a posição na região não é divulgada', () => {
    expect(positionCard({ ...base, mine: row(42), regionPlace: null }).hero).toBe('42º');
  });

  it('marca pontos com treino digitado', () => {
    expect(positionCard({ ...base, mine: { ...row(2), manual: true }, regionPlace: 1 }).manual).toBe(true);
  });

  it('leva a medalha mais nova', () => {
    const medals = [
      { season: '2026-11-01', kind: 'constancia', place: 1 },
      { season: '2026-10-01', kind: 'geral', place: 2 },
    ];
    expect(positionCard({ ...base, mine: row(2), regionPlace: 1, medals }).seals[0].label).toBe('Constância do mês');
  });
});

it('medalCard só fala em lugar quando a medalha é de pódio', () => {
  expect(medalCard('Bia', { season: '2026-11-01', kind: 'geral', place: 2 }).caption).toBe('2º lugar');
  expect(medalCard('Bia', { season: '2026-11-01', kind: 'constancia', place: 1 }).caption).not.toContain('lugar');
});

it('twoLines divide perto do meio', () => {
  expect(twoLines('Rei ou rainha da musculação')).toEqual(['Rei ou rainha', 'da musculação']);
  expect(twoLines('Região')).toEqual(['Região']);
});

it('shortName corta por palavra e só depois por letra', () => {
  const upTo = (n: number) => (name: string) => name.length <= n;
  expect(shortName('Supino reto com barra', upTo(18))).toBe('Supino reto');
  expect(shortName('Supino reto', upTo(18))).toBe('Supino reto');
  expect(shortName('Desenvolvimento', upTo(8))).toBe('Desenvo…');
});
