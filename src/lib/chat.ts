import { dayInBrasilia } from '@/lib/utils';
import { timeInBrasilia } from '@/lib/lessons';

const daysBetween = (day: string, today: string) => Math.round((Date.parse(today) - Date.parse(day)) / 86_400_000);

/** Título do dia dentro da conversa: "Hoje", "Ontem", "Segunda-feira" ou "12/11/2026". */
export function chatDay(sentAt: string | Date, now: Date = new Date()) {
  const day = dayInBrasilia(sentAt);
  const ago = daysBetween(day, dayInBrasilia(now));
  if (ago <= 0) return 'Hoje';
  if (ago === 1) return 'Ontem';
  if (ago < 7) {
    const name = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', weekday: 'long' }).format(new Date(sentAt));
    return name.charAt(0).toUpperCase() + name.slice(1);
  }
  return day.split('-').reverse().join('/');
}

/** Quando foi a última mensagem, na lista de conversas: a hora se foi hoje, senão o dia. */
export function chatWhen(sentAt: string | Date, now: Date = new Date()) {
  const day = chatDay(sentAt, now);
  return day === 'Hoje' ? timeInBrasilia(sentAt) : day.replace('-feira', '');
}
