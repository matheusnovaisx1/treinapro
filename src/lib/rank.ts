// Regras e textos do rank regional. A pontuação que vale é a do banco
// (rank_scores em supabase/migrations/016_rank_regional.sql); se mudar um número
// aqui, mude lá também.
import type { MedalKind } from '@/lib/supabase/database.types';

/** Taxa e prêmio ficam desligados até a questão legal ser resolvida. */
export const PRIZE_ENABLED = false;

export const RANK_RULES = {
  dayPoints: 40,
  minMinutes: 20,
  maxMinutes: 60,
  bestDaysPerWeek: 5,
  minRegionParticipants: 5,
  consistencyDays: 12,
} as const;

export type RegionRow = {
  region_id: number;
  name: string;
  participants: number | null;
  score: number | null;
  place: number | null;
};

export type RankRow = {
  display_name: string;
  points: number;
  active_days: number;
  minutes: number;
  place: number;
  is_me: boolean;
  in_prize: boolean; // pagou a taxa do mês
};

/** Pontos de um dia a partir dos minutos treinados. */
export function dayPoints(minutes: number): number {
  if (minutes < RANK_RULES.minMinutes) return 0;
  return RANK_RULES.dayPoints + Math.min(minutes, RANK_RULES.maxMinutes);
}

/** Primeiro dia do mês (YYYY-MM-01) no fuso de Brasília; offset -1 = mês passado. */
export function season(offset = 0, now = new Date()): string {
  const [y, m] = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(now).split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + offset, 1)).toISOString().slice(0, 10);
}

export function seasonLabel(s: string): string {
  return new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${s}T00:00:00Z`));
}

/** Faixa de calor de 1 a 5, da menor para a maior nota entre as regiões divulgadas. */
export function heatLevel(score: number | null, scores: number[]): 1 | 2 | 3 | 4 | 5 | null {
  if (score === null || !scores.length) return null;
  const min = Math.min(...scores);
  const max = Math.max(...scores);
  if (max === min) return 5;
  return Math.min(5, Math.floor(((score - min) / (max - min)) * 5) + 1) as 1 | 2 | 3 | 4 | 5;
}

/**
 * Mapa esquemático do DF: um bloco por região, em posição aproximada (norte em
 * cima, oeste à esquerda). Blocos iguais deixam regiões pequenas, como Varjão e
 * Candangolândia, tão fáceis de ver e tocar quanto Planaltina.
 */
export const REGION_TILES: Record<number, { row: number; col: number; short: string }> = {
  4: { row: 1, col: 1, short: 'Brazl.' },
  31: { row: 1, col: 4, short: 'Fercal' },
  26: { row: 1, col: 5, short: 'Sob. II' },
  34: { row: 1, col: 6, short: 'Arapo.' },
  6: { row: 1, col: 7, short: 'Planalt.' },
  32: { row: 2, col: 1, short: 'Sol N.' },
  9: { row: 2, col: 2, short: 'Ceilân.' },
  30: { row: 2, col: 3, short: 'V. Pires' },
  25: { row: 2, col: 4, short: 'Estrut.' },
  23: { row: 2, col: 5, short: 'Varjão' },
  5: { row: 2, col: 6, short: 'Sobrad.' },
  12: { row: 3, col: 1, short: 'Samam.' },
  3: { row: 3, col: 2, short: 'Taguat.' },
  20: { row: 3, col: 3, short: 'Á. Claras' },
  29: { row: 3, col: 4, short: 'SIA' },
  11: { row: 3, col: 5, short: 'Cruz.' },
  18: { row: 3, col: 6, short: 'L. Norte' },
  28: { row: 3, col: 7, short: 'Itapoã' },
  15: { row: 4, col: 1, short: 'Recanto' },
  21: { row: 4, col: 2, short: 'R. F. II' },
  33: { row: 4, col: 3, short: 'Arniq.' },
  10: { row: 4, col: 4, short: 'Guará' },
  22: { row: 4, col: 5, short: 'Sudo.' },
  1: { row: 4, col: 6, short: 'Plano P.' },
  7: { row: 4, col: 7, short: 'Paranoá' },
  35: { row: 5, col: 1, short: 'Á. Quente' },
  17: { row: 5, col: 3, short: 'R. Fundo' },
  8: { row: 5, col: 4, short: 'N. Band.' },
  19: { row: 5, col: 5, short: 'Candan.' },
  16: { row: 5, col: 6, short: 'L. Sul' },
  27: { row: 5, col: 7, short: 'Jd. Bot.' },
  2: { row: 6, col: 3, short: 'Gama' },
  24: { row: 6, col: 4, short: 'P. Way' },
  13: { row: 6, col: 5, short: 'S. Maria' },
  14: { row: 6, col: 7, short: 'S. Seb.' },
};

export const MEDALS: Record<MedalKind, { emoji: string; label: string; how: string; podium: boolean }> = {
  geral: { emoji: '🏆', label: 'Destaque do DF', how: 'Os 3 primeiros do rank geral do mês', podium: true },
  regiao: { emoji: '📍', label: 'Destaque da região', how: 'Os 3 primeiros de cada região', podium: true },
  aerobico: { emoji: '🏃', label: 'Rei ou rainha do aeróbico', how: 'Mais minutos de aeróbico no mês (até 60 por dia)', podium: true },
  musculacao: { emoji: '🏋️', label: 'Rei ou rainha da musculação', how: 'Mais minutos de musculação no mês, com relógio ou anel (até 60 por dia)', podium: true },
  constancia: {
    emoji: '🔥',
    label: 'Constância do mês',
    how: `Todo mundo que treinar ${RANK_RULES.consistencyDays} dias ou mais no mês`,
    podium: false,
  },
  regiao_campea: { emoji: '🗺️', label: 'Região campeã', how: 'Todos que pontuaram na região vencedora', podium: false },
};
