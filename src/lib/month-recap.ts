// Resumo do mês do aluno: o que ele treinou, as cargas que subiram e as medalhas.
// Sem tabela nova: sai do histórico, como a sequência e as conquistas.
import { computeAchievements } from '@/lib/achievements';
import { MEDALS, season } from '@/lib/rank';
import type { EarnedMedal } from '@/lib/rank-card';
import { computeStreak, trainedDays } from '@/lib/streak';
import type { createClient } from '@/lib/supabase/server';
import type { MedalKind } from '@/lib/supabase/database.types';
import { dayInBrasilia } from '@/lib/utils';
import { exerciseNames } from '@/lib/workout-history';

export type LoadGain = { id: string; name: string; from: number; to: number };
/** `kind` é o tipo da medalha do rank ou da conquista do app (streak, total, record). */
export type RecapMedal = { id: string; kind: string; label: string; place: number | null };

export type MonthRecap = {
  season: string;
  days: number; // dias treinados, pela regra da sequência
  workouts: number; // treinos concluídos no app
  bestRun: number; // maior sequência dentro do mês
  gains: LoadGain[]; // da maior evolução para a menor
  medals: RecapMedal[];
  manual: boolean; // tem treino digitado no meio
};

type Log = { completed_at: string; loads: unknown };
type Measured = { started_at: string; ended_at: string };
type Manual = { day: string; minutes: number };

const weightOf = (entry: { weight?: string } | null) => parseFloat(String(entry?.weight ?? '').replace(',', '.'));
const loadsOf = (log: Log) =>
  Object.entries((log.loads as Record<string, { weight?: string }> | null) ?? {}).flatMap(([id, v]) => {
    const weight = weightOf(v);
    return weight > 0 ? [[id, weight] as const] : [];
  });

/**
 * Exercícios em que a maior carga do mês passou a maior de antes dele. Quem fez o
 * exercício pela primeira vez no mês é comparado com a primeira carga que usou.
 */
export function loadGains(before: Log[], during: Log[], names: Map<string, string>): LoadGain[] {
  const from = new Map<string, number>();
  for (const log of before) for (const [id, w] of loadsOf(log)) from.set(id, Math.max(from.get(id) ?? 0, w));
  const to = new Map<string, number>();
  for (const log of [...during].sort((a, b) => Date.parse(a.completed_at) - Date.parse(b.completed_at))) {
    for (const [id, w] of loadsOf(log)) {
      if (!from.has(id)) from.set(id, w);
      to.set(id, Math.max(to.get(id) ?? 0, w));
    }
  }
  return [...to]
    .map(([id, weight]) => ({ id, name: names.get(id) ?? '', from: from.get(id)!, to: weight }))
    .filter((g) => g.name && g.to > g.from)
    .sort((a, b) => b.to / b.from - a.to / a.from);
}

export function buildRecap(input: {
  season: string;
  logs: Log[];
  measured: Measured[];
  manual: Manual[];
  rankMedals: EarnedMedal[];
  names: Map<string, string>;
}): MonthRecap {
  const month = input.season.slice(0, 7);
  const monthOf = (log: Log) => dayInBrasilia(log.completed_at).slice(0, 7);
  const before = input.logs.filter((l) => monthOf(l) < month);
  const during = input.logs.filter((l) => monthOf(l) === month);

  const summary = (manual: Manual[]) => {
    const all = trainedDays(input.logs, input.measured, manual).filter((d) => d.slice(0, 7) <= month);
    const unlocked = (days: string[], logs: Log[]) =>
      computeAchievements(computeStreak(days).best, logs.length, new Set(logs.flatMap(loadsOf).map(([id]) => id)).size);
    const had = new Set(unlocked(all.filter((d) => d.slice(0, 7) < month), before).map((a) => a.id));
    return {
      days: all.filter((d) => d.startsWith(month)),
      won: unlocked(all, [...before, ...during]).filter((a) => !had.has(a.id)),
    };
  };
  const { days, won } = summary(input.manual);
  const without = summary([]);

  const counted = new Set(days);
  const manual =
    input.manual.some((m) => counted.has(m.day)) || won.map((a) => a.id).join() !== without.won.map((a) => a.id).join();

  return {
    season: input.season,
    days: days.length,
    workouts: during.length,
    bestRun: computeStreak(days).best,
    gains: loadGains(before, during, input.names),
    medals: [
      ...input.rankMedals
        .filter((m) => m.season === input.season && m.kind in MEDALS)
        .map((m) => {
          const info = MEDALS[m.kind as MedalKind];
          return { id: m.kind, kind: m.kind, label: info.label, place: info.podium ? m.place : null };
        }),
      // As mais difíceis primeiro.
      ...[...won].reverse().map((a) => ({ id: a.id, kind: a.id.split('-')[0], label: a.label, place: null })),
    ],
    manual,
  };
}

export async function loadRecap(
  supabase: ReturnType<typeof createClient>,
  userId: string,
  studentId: string | undefined,
  month: string
): Promise<MonthRecap> {
  const results = await Promise.all([
    studentId
      ? supabase.from('workout_logs').select('completed_at, loads').eq('student_id', studentId).order('completed_at', { ascending: false }).limit(1000)
      : { data: null, error: null },
    studentId ? supabase.from('workouts').select('id, days').eq('student_id', studentId) : { data: null, error: null },
    supabase.from('rank_activities').select('started_at, ended_at').eq('profile_id', userId).order('started_at', { ascending: false }).limit(1000),
    supabase.from('rank_manual_activities').select('day, minutes').eq('profile_id', userId).order('day', { ascending: false }).limit(1000),
    supabase.from('rank_medals').select('season, kind, place').eq('profile_id', userId).eq('season', month),
  ]);
  // Um pedaço faltando viraria um número errado no cartão da pessoa.
  for (const { error } of results) if (error) throw error;
  const [{ data: logs }, { data: workouts }, { data: measured }, { data: manual }, { data: rankMedals }] = results;

  return buildRecap({
    season: month,
    logs: logs ?? [],
    measured: measured ?? [],
    manual: manual ?? [],
    rankMedals: rankMedals ?? [],
    names: exerciseNames(workouts ?? []),
  });
}

/** Quando o Início lembra do resumo: nos 3 últimos dias do mês e nos 7 primeiros do seguinte. */
export function recapToShow(now = new Date()): { season: string; isPast: boolean } | null {
  const day = Number(dayInBrasilia(now).slice(8));
  if (day <= 7) return { season: season(-1, now), isPast: true };
  const [y, m] = dayInBrasilia(now).split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate() - day < 3 ? { season: season(0, now), isPast: false } : null;
}

export const RECAP_PATH = '/aluno/evolucao/resumo';
export const recapHref = (isPast: boolean) => (isPast ? `${RECAP_PATH}?mes=anterior` : RECAP_PATH);

/** "2026-12-01" vira "dezembro". */
export const monthName = (s: string) =>
  new Intl.DateTimeFormat('pt-BR', { month: 'long', timeZone: 'UTC' }).format(new Date(`${s}T00:00:00Z`));

export const formatKg = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
