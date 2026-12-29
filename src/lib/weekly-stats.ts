import { currentWeek, dayInBrasilia } from '@/lib/utils';

export type WeeklyStat = { week: string; trainings: number; avgPse: number | null };

/** Treinos e esforço médio por semana (segunda a domingo, horário de Brasília), da mais antiga à atual. */
export function weeklyStats(logs: { completed_at: string; pse: number | null }[], count = 8, now = new Date()): WeeklyStat[] {
  const monday = new Date(`${currentWeek([], now).days[0].date}T12:00:00Z`).getTime();
  return Array.from({ length: count }, (_, i) => {
    const day = (offset: number) => new Date(monday + ((i - count + 1) * 7 + offset) * 86_400_000).toISOString().slice(0, 10);
    const [from, to] = [day(0), day(6)];
    const inWeek = logs.filter((l) => {
      const d = dayInBrasilia(l.completed_at);
      return d >= from && d <= to;
    });
    const efforts = inWeek.flatMap((l) => (l.pse == null ? [] : [l.pse]));
    return {
      week: from.slice(5).split('-').reverse().join('/'),
      trainings: inWeek.length,
      avgPse: efforts.length ? Number((efforts.reduce((a, b) => a + b, 0) / efforts.length).toFixed(1)) : null,
    };
  });
}
