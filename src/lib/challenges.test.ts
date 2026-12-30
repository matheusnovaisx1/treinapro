import { describe, it, expect } from 'vitest';
import { challengeStatus, medal, daysLeft } from './challenges';

describe('challengeStatus', () => {
  it('classifica agendado/ativo/encerrado', () => {
    expect(challengeStatus('2026-08-01', '2026-08-31', new Date('2026-07-20T12:00:00-03:00'))).toBe('scheduled');
    expect(challengeStatus('2026-08-01', '2026-08-31', new Date('2026-08-15T12:00:00-03:00'))).toBe('active');
    expect(challengeStatus('2026-08-01', '2026-08-31', new Date('2026-09-01T12:00:00-03:00'))).toBe('ended');
  });

  it('inclui os dias de borda como ativo', () => {
    expect(challengeStatus('2026-08-01', '2026-08-31', new Date('2026-08-01T12:00:00-03:00'))).toBe('active');
    expect(challengeStatus('2026-08-01', '2026-08-31', new Date('2026-08-31T12:00:00-03:00'))).toBe('active');
  });
});

describe('medal', () => {
  it('dá medalha só para o pódio', () => {
    expect(medal(1)).toBe('🥇');
    expect(medal(2)).toBe('🥈');
    expect(medal(3)).toBe('🥉');
    expect(medal(4)).toBeNull();
  });
});

describe('daysLeft', () => {
  it('conta dias restantes e null quando encerrado', () => {
    expect(daysLeft('2026-08-31', new Date('2026-08-29T12:00:00-03:00'))).toBe(2);
    expect(daysLeft('2026-08-31', new Date('2026-09-05T12:00:00-03:00'))).toBeNull();
  });
});

it('às 22h em Brasília o desafio que termina hoje ainda está em andamento', () => {
  expect(challengeStatus('2026-08-01', '2026-08-31', new Date('2026-08-31T22:00:00-03:00'))).toBe('active');
});
