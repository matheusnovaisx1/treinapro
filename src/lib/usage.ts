// Números de uso (ver migration 025): tipos e frases da tela /numeros.

export type UsageReport = {
  today: string;
  since: string | null; // primeiro dia medido
  totals: { solo: number; students: number; personals: number };
  active: [number, number]; // últimos 7 dias e os 7 anteriores
  returned: number;
  accounts: [number, number];
  workouts: [number, number];
  weeks: { from: string; to: string; people: number }[] | null;
  before: { home: number; signup: number; accounts: number; unfinished: number };
  solo: number[];
  students: number[];
  personals: number[];
};

/** Com menos gente que isto, uma pessoa muda o resultado inteiro. */
export const FEW_PEOPLE = 10;

/** "2026-12-29" vira "29/12". */
export function shortDay(day: string) {
  return day.slice(5).split('-').reverse().join('/');
}

/** Dias completos ou não desde que a medição começou, contando hoje. */
export function daysMeasured(report: Pick<UsageReport, 'today' | 'since'>) {
  if (!report.since) return 0;
  return Math.round((Date.parse(report.today) - Date.parse(report.since)) / 86_400_000) + 1;
}

export function compare([now, before]: [number, number]) {
  if (now === before) return 'Igual à semana anterior';
  const diff = Math.abs(now - before);
  return `${diff} a ${now > before ? 'mais' : 'menos'} que na semana anterior`;
}

/** Etapa em que mais gente parou. Empate fica com a primeira. */
export function biggestDrop(counts: number[]) {
  let worst: { step: number; lost: number; of: number } | null = null;
  for (let step = 1; step < counts.length; step++) {
    const lost = counts[step - 1] - counts[step];
    if (lost > (worst?.lost ?? 0)) worst = { step, lost, of: counts[step - 1] };
  }
  return worst;
}
