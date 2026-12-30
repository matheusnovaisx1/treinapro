import { pixCode, type PixKeyType } from '@/lib/pix';
import { formatCurrencyBRL } from '@/lib/utils';

export type FeeCharge = {
  id: string;
  month: string;
  due_on: string;
  amount_cents: number;
  informed_at: string | null;
  paid_at: string | null;
  waived_at: string | null;
};
export type FeeRow = FeeCharge & { student_id: string | null; name: string | null; phone: string | null };
export type FeePix = { type: PixKeyType; key: string; name: string; city: string };
export type FeeMine = {
  personal_name: string | null;
  amount_cents: number | null;
  due_day: number | null;
  pix: FeePix | null;
  charges: FeeCharge[];
};

export type FeeStatus = 'paga' | 'dispensada' | 'avisada' | 'atrasada' | 'aberta';

export function feeStatus(c: FeeCharge, today: string): FeeStatus {
  if (c.paid_at) return 'paga';
  if (c.waived_at) return 'dispensada';
  if (c.informed_at) return 'avisada';
  return c.due_on < today ? 'atrasada' : 'aberta';
}

const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

/** "Vence hoje", "Vence em 3 dias", "Venceu ontem", "Venceu há 4 dias". */
export function dueText(dueOn: string, today: string) {
  const days = daysBetween(today, dueOn);
  if (days === 0) return 'Vence hoje';
  if (days === 1) return 'Vence amanhã';
  if (days > 1) return `Vence em ${days} dias`;
  return days === -1 ? 'Venceu ontem' : `Venceu há ${-days} dias`;
}

/** Dia e mês, como "10/01". */
export const shortDue = (dueOn: string) => dueOn.slice(5).split('-').reverse().join('/');

/** "janeiro", ou "dezembro de 2025" fora do ano atual. */
export function monthName(month: string, today: string) {
  const name = new Intl.DateTimeFormat('pt-BR', { month: 'long', timeZone: 'UTC' }).format(new Date(`${month.slice(0, 7)}-15T12:00:00Z`));
  return month.slice(0, 4) === today.slice(0, 4) ? name : `${name} de ${month.slice(0, 4)}`;
}

/** Primeiro dia do mês, alguns meses para frente ou para trás. */
export function shiftMonth(month: string, by: number) {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 10);
}

export const brl = (cents: number) => formatCurrencyBRL(cents / 100);

/** "200", "R$ 1.250,50" e "199.90" viram centavos; null quando não dá para entender. */
export function parseBRL(text: string): number | null {
  const clean = text.replace(/[R$\s\u00a0]/g, '');
  if (!/^\d[\d.]*(,\d{1,2})?$/.test(clean)) return null;
  const plain = clean.includes(',') || !/^\d+\.\d{1,2}$/.test(clean) ? clean.replace(/\./g, '').replace(',', '.') : clean;
  const cents = Math.round(Number(plain) * 100);
  return Number.isFinite(cents) ? cents : null;
}

/** Mensagem pronta para o WhatsApp, com o Pix no fim para ser fácil de copiar. */
export function reminderMessage(c: FeeCharge & { name: string | null }, pix: FeePix | null, today: string) {
  const first = c.name?.trim().split(/\s+/)[0];
  const text = `Oi${first ? `, ${first}` : ''}! Passando para lembrar da mensalidade de ${monthName(c.month, today)}, ${brl(c.amount_cents)}, com vencimento em ${shortDue(c.due_on)}.`;
  if (!pix) return text;
  return `${text}\n\nPix copia e cola:\n${pixCode({ ...pix, cents: c.amount_cents })}`;
}
