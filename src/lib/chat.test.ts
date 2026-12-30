import { describe, expect, it } from 'vitest';
import { chatDay, chatWhen } from './chat';

const now = new Date('2026-12-30T15:00:00Z'); // quarta, meio-dia em Brasília

describe('dia e hora no chat', () => {
  it('usa o dia de Brasília', () => {
    expect(chatDay('2026-12-30T03:30:00Z', now)).toBe('Hoje');
    expect(chatDay('2026-12-30T02:30:00Z', now)).toBe('Ontem'); // 23h30 de terça
    expect(chatDay('2026-12-28T15:00:00Z', now)).toBe('Segunda-feira');
    expect(chatDay('2026-12-23T15:00:00Z', now)).toBe('23/12/2026'); // outra quarta
  });

  it('na lista, mostra a hora só para hoje', () => {
    expect(chatWhen('2026-12-30T12:05:00Z', now)).toBe('09:05');
    expect(chatWhen('2026-12-28T15:00:00Z', now)).toBe('Segunda');
    expect(chatWhen('2026-12-26T15:00:00Z', now)).toBe('Sábado');
  });
});
