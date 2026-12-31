import { describe, expect, it } from 'vitest';
import { dueText, feeStatus, monthName, parseBRL, reminderMessage, shiftMonth, type FeeCharge } from './fees';

const charge: FeeCharge = {
  id: 'c1', month: '2026-12-01', due_on: '2026-12-10', amount_cents: 20000, informed_at: null, paid_at: null, waived_at: null,
};

describe('mensalidades', () => {
  it('situação de cada cobrança', () => {
    expect(feeStatus(charge, '2026-12-10')).toBe('aberta');
    expect(feeStatus(charge, '2026-12-11')).toBe('atrasada');
    expect(feeStatus({ ...charge, informed_at: 'x' }, '2026-12-11')).toBe('avisada');
    expect(feeStatus({ ...charge, informed_at: 'x', paid_at: 'x' }, '2026-12-11')).toBe('paga');
  });

  it('vencimento em palavras', () => {
    expect(['2026-12-10', '2026-12-09', '2026-12-05', '2026-12-11', '2026-12-14'].map((d) => dueText('2026-12-10', d))).toEqual([
      'Vence hoje', 'Vence amanhã', 'Vence em 5 dias', 'Venceu ontem', 'Venceu há 4 dias',
    ]);
  });

  it('meses', () => {
    expect(monthName('2026-12-01', '2026-12-30')).toBe('dezembro');
    expect(monthName('2026-12-01', '2027-01-02')).toBe('dezembro de 2026');
    expect(shiftMonth('2026-12-01', 1)).toBe('2027-01-01');
    expect(shiftMonth('2026-01-01', -1)).toBe('2025-12-01');
  });

  it('entende o valor digitado', () => {
    expect(['200', 'R$ 200,00', '1.250,50', '1.250', '199.90', '199,9'].map(parseBRL)).toEqual([20000, 20000, 125050, 125000, 19990, 19990]);
    expect(['', 'abc', '-10', '10,999', '1,2,3'].map(parseBRL)).toEqual([null, null, null, null, null]);
  });

  it('mensagem do WhatsApp termina com o Pix', () => {
    const text = reminderMessage({ ...charge, name: 'Ana Souza' }, { type: 'email', key: 'a@b.com', name: 'Bruno', city: 'BRASILIA' }, '2026-12-08');
    expect(text).toContain('Oi, Ana! Passando para lembrar da mensalidade de dezembro');
    expect(text.split('\n').at(-1)).toMatch(/^000201.*6304[0-9A-F]{4}$/);
    expect(reminderMessage({ ...charge, name: null }, null, '2026-12-08')).not.toContain('Pix');
  });
});
