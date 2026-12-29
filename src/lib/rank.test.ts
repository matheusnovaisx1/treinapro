import { describe, it, expect } from 'vitest';
import { dayPoints, heatLevel, REGION_TILES, season, seasonLabel } from './rank';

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

describe('REGION_TILES', () => {
  it('tem as 35 regiões, cada uma em um lugar próprio', () => {
    const tiles = Object.values(REGION_TILES);
    expect(Object.keys(REGION_TILES).map(Number).sort((a, b) => a - b)).toEqual(Array.from({ length: 35 }, (_, i) => i + 1));
    expect(new Set(tiles.map((t) => `${t.row}-${t.col}`)).size).toBe(35);
  });
});
