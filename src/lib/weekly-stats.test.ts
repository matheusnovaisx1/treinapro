import { describe, expect, it } from 'vitest';
import { weeklyStats } from './weekly-stats';
import { safePath } from './safe-path';

describe('weeklyStats', () => {
  it('separa por semana no horário de Brasília e calcula o esforço médio', () => {
    const now = new Date('2026-12-29T15:00:00Z'); // terça
    const weeks = weeklyStats(
      [
        { completed_at: '2026-12-28T02:30:00Z', pse: 4 }, // ainda domingo em Brasília
        { completed_at: '2026-12-28T12:00:00Z', pse: 6 },
        { completed_at: '2026-12-29T12:00:00Z', pse: 9 },
        { completed_at: '2026-12-29T13:00:00Z', pse: null },
        { completed_at: '2026-01-01T13:00:00Z', pse: 1 },
      ],
      8,
      now
    );
    expect(weeks).toHaveLength(8);
    expect(weeks[7]).toEqual({ week: '28/12', trainings: 3, avgPse: 7.5 });
    expect(weeks[6]).toEqual({ week: '21/12', trainings: 1, avgPse: 4 });
    expect(weeks[0]).toEqual({ week: '09/11', trainings: 0, avgPse: null });
  });
});

describe('safePath', () => {
  it('só aceita caminhos do próprio site', () => {
    expect(safePath('/convite/abc')).toBe('/convite/abc');
    for (const bad of [null, '', 'https://x.com', '//x.com', '/\\x.com', '/\t/x.com', 'javascript:alert(1)']) {
      expect(safePath(bad)).toBeNull();
    }
  });
});
