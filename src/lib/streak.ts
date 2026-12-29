import { RANK_RULES } from '@/lib/rank';
import { dayInBrasilia } from '@/lib/utils';

/** Dias de descanso seguidos que a sequência aguenta. Descansar faz parte do treino. */
export const MAX_REST_DAYS = 2;

/** A partir de quantos dias sem folga o app sugere descansar. */
const SUGGEST_REST_AFTER = 6;

export type Streak = {
  /** Dias treinados na sequência atual. Os de descanso não somam, só não quebram. */
  current: number;
  /** Maior sequência que a pessoa já teve. */
  best: number;
  /** Primeiro dia (AAAA-MM-DD) da sequência atual. */
  start: string | null;
  trainedToday: boolean;
  /** Sem treino hoje, a sequência acaba. */
  lastChance: boolean;
  /** Muitos dias sem folga: hora de sugerir descanso. */
  shouldRest: boolean;
};

type RankActivity = { started_at: string; ended_at: string };
type ManualActivity = { day: string; minutes: number };

const dayNumber = (day: string) => Date.parse(`${day}T00:00:00Z`) / 86_400_000;

/**
 * Dias (AAAA-MM-DD, Brasília) em que a pessoa treinou: concluiu um treino no app
 * ou somou no rank os minutos que valem ponto.
 */
export function trainedDays(
  logs: { completed_at: string }[] | null,
  measured: RankActivity[] | null = null,
  manual: ManualActivity[] | null = null
): string[] {
  const days = new Set((logs ?? []).map((l) => dayInBrasilia(l.completed_at)));

  const minutes = new Map<string, number>();
  const add = (day: string, value: number) => minutes.set(day, (minutes.get(day) ?? 0) + value);
  // Celular e relógio podem registrar a mesma atividade: horário repetido conta uma vez.
  let countedUntil = 0;
  const byStart = (measured ?? [])
    .map((a) => ({ start: Date.parse(a.started_at), end: Date.parse(a.ended_at) }))
    .sort((a, b) => a.start - b.start);
  for (const { start, end } of byStart) {
    const from = Math.max(start, countedUntil);
    if (end <= from) continue;
    add(dayInBrasilia(new Date(start)), (end - from) / 60_000);
    countedUntil = end;
  }
  for (const m of manual ?? []) add(m.day, m.minutes);
  for (const [day, total] of minutes) if (total >= RANK_RULES.minMinutes) days.add(day);

  return [...days].sort();
}

export function computeStreak(days: string[], today = dayInBrasilia(new Date())): Streak {
  const sorted = [...new Set(days)].filter((d) => d <= today).sort();
  let run = 0; // dias treinados na sequência
  let inRow = 0; // dias treinados sem nenhuma folga
  let best = 0;
  let start: string | null = null;
  let last: string | null = null;

  for (const day of sorted) {
    const gap = last ? dayNumber(day) - dayNumber(last) : Infinity;
    if (gap > MAX_REST_DAYS + 1) {
      run = 0;
      start = day;
    }
    run += 1;
    inRow = gap === 1 ? inRow + 1 : 1;
    best = Math.max(best, run);
    last = day;
  }

  const since = last ? dayNumber(today) - dayNumber(last) : Infinity;
  const alive = since <= MAX_REST_DAYS + 1;
  return {
    current: alive ? run : 0,
    best,
    start: alive ? start : null,
    trainedToday: since === 0,
    lastChance: since === MAX_REST_DAYS + 1,
    shouldRest: since <= 1 && inRow >= SUGGEST_REST_AFTER,
  };
}

/** Frase que acompanha o número da sequência. */
export function streakMessage(s: Streak): string {
  if (!s.current) {
    return s.best > 1 ? `Treine hoje e comece outra. Seu recorde é de ${s.best} dias.` : 'Treine hoje e comece a sua.';
  }
  if (s.lastChance) return 'Treine hoje para não perder a sequência.';
  if (s.shouldRest) {
    return s.trainedToday
      ? 'Você treina há dias sem folga. Descanse amanhã: a sequência continua.'
      : 'Você treina há dias sem folga. Pode descansar hoje: a sequência continua.';
  }
  if (s.trainedToday) return `Hoje já está garantido. Até ${MAX_REST_DAYS} dias de descanso não quebram a sequência.`;
  return 'Treine hoje para somar mais um dia. Se for dia de descanso, ela continua.';
}
