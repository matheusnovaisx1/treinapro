// Regras e textos do rank regional. A pontuação que vale é a do banco
// (rank_scores em supabase/migrations/016_rank_regional.sql); se mudar um número
// aqui, mude lá também.
import type { Database, FriendStatus, MedalKind } from '@/lib/supabase/database.types';

/**
 * Sorteio, taxa e prêmio estão fora do rank por decisão de quem é dono do app
 * (2026-12-30). Com false, a aba Prêmio e as marcas de quem concorre não aparecem.
 * Antes de ligar: resolver a questão legal e voltar o aviso sobre prêmio nos textos.
 */
export const PRIZE_ENABLED = false;

export const RANK_RULES = {
  dayPoints: 40,
  minMinutes: 20,
  maxMinutes: 60,
  bestDaysPerWeek: 5,
  minRegionParticipants: 5,
  consistencyDays: 12,
} as const;

/** Dias diferentes que a pessoa indicada precisa treinar, igual ao da migration 048. */
export const REFERRAL_DAYS = 3;

/** Regras do rank dos personais, iguais às da migration 024. */
export const PERSONAL_RULES = {
  minStudents: 3, // alunos contando para a turma aparecer
  minDays: 3, // dias de treino no mês para o aluno contar
} as const;

/** Limites do registro manual, iguais aos da tabela rank_manual_activities. */
export const MANUAL_RULES = { minMinutes: 5, maxMinutes: 180 } as const;

export type RegionRow = {
  region_id: number;
  name: string;
  participants: number | null;
  score: number | null;
  place: number | null;
};

export type RankRow = {
  n: number; // linha na lista; não repete em empate
  total: number;
  display_name: string;
  points: number;
  active_days: number;
  minutes: number;
  place: number;
  is_me: boolean;
  in_prize: boolean; // pagou a taxa do mês
  manual: boolean; // tem treino digitado contando nos pontos
  profile_code?: string; // abre o perfil do rank; não é o id da conta
  photo?: string | null; // só vem se a pessoa quis mostrar no rank
};

export type RankMedal = { season: string; kind: MedalKind; place: number };

/** Quem entrou no rank antes disto aceitou um texto que não citava o perfil (PR 40 no ar). */
const PROFILE_SINCE = Date.parse('2026-12-30T14:28:00Z');

export function joinedBeforeProfile(consentAt: string): boolean {
  return Date.parse(consentAt) < PROFILE_SINCE;
}

/** O que todos veem ao tocar em alguém no rank (rank_profile, migration 030). */
export type RankProfile = {
  display_name: string;
  region: string;
  member_since: string; // primeiro dia do mês em que criou a conta
  active_days: number; // dias que valeram ponto desde que entrou no rank
  is_me: boolean;
  medals: RankMedal[]; // da mais nova para a mais antiga
  photo?: string | null;
};

export type PersonalRow = Database['public']['Functions']['rank_personal_profiles']['Returns'][number];

/** O que falta para a turma aparecer no rank dos personais. Nulo quando já aparece. */
export function personalNextStep(p: { students: number; joined: number; counting: number }): string | null {
  const { minStudents, minDays } = PERSONAL_RULES;
  if (p.counting >= minStudents) return null;
  const missing = (n: number) => (n === 1 ? 'Falta 1 aluno' : `Faltam ${n} alunos`);
  if (p.students < minStudents) return `${missing(minStudents - p.students)} na sua turma. Convide pela tela inicial.`;
  if (p.joined < minStudents) return `${missing(minStudents - p.joined)} entrar no rank. Mande o convite abaixo.`;
  return `${missing(minStudents - p.counting)} completar ${minDays} dias de treino neste mês.`;
}

export type DuelRow = {
  duel: number;
  side_1: number[]; // ids de região
  side_2: number[];
  score_1: number | null; // nulo até 5 pessoas pontuarem em cada lado
  score_2: number | null;
  winner: 0 | 1 | 2 | null; // 0 = empate
  closed: boolean;
  my_side: 1 | 2 | null;
};

/** Nome de um lado do duelo: a região, ou o time quando várias jogam juntas. */
export function duelSide(duel: DuelRow, side: 1 | 2, names: Map<number, string>): string {
  const ids = side === 1 ? duel.side_1 : duel.side_2;
  if (ids.length === 1) return names.get(ids[0]) ?? 'Região';
  return side === 1 ? 'Time Fogo' : 'Time Raio';
}

/** Dias que faltam para a semana (seg a dom) acabar, contando hoje, no fuso de Brasília. */
export function daysLeftInWeek(now = new Date()): number {
  const [y, m, d] = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(now).split('-').map(Number);
  return 7 - ((new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7);
}

export type Friend = { id: string; display_name: string; status: FriendStatus };

/** Cookie que guarda o convite de amigo enquanto a pessoa cria a conta ou entra. */
export const FRIEND_COOKIE = 'tp_amigo';

export function isFriendCode(code: unknown): code is string {
  return typeof code === 'string' && /^[0-9a-f]{12}$/.test(code);
}

export type DayOption = { value: string; label: string };

/** Hoje e os 6 dias anteriores no fuso de Brasília, para escolher quando foi o treino. */
export function lastDays(now = new Date()): DayOption[] {
  const [y, m, d] = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(now).split('-').map(Number);
  const weekday = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit', timeZone: 'UTC' });
  return Array.from({ length: 7 }, (_, i) => {
    const date = new Date(Date.UTC(y, m - 1, d - i));
    return { value: date.toISOString().slice(0, 10), label: i === 0 ? 'Hoje' : i === 1 ? 'Ontem' : weekday.format(date) };
  });
}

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

/** 1318 vira "1.318". O pt-BR do Intl só separa a partir de 5 dígitos em alguns motores. */
export function formatPoints(n: number): string {
  return String(n).replace(/\B(?=(\d{3})+$)/g, '.');
}

/** Dias que faltam para o mês fechar, contando hoje, no fuso de Brasília. */
export function daysLeftInSeason(now = new Date()): number {
  const [y, m, d] = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(now).split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate() - d + 1;
}

/**
 * Quem está logo acima e quantos pontos faltam para passar. O banco sempre manda
 * essa pessoa junto com a primeira parte da lista (rank_board_rows).
 */
export function nextRival(rows: RankRow[]): { name: string; gap: number } | null {
  const me = rows.find((r) => r.is_me);
  if (!me) return null;
  const above = rows.filter((r) => r.points > me.points).at(-1);
  if (!above) return null;
  return { name: above.display_name, gap: above.points - me.points + 1 };
}

/** O recado para a pessoa: o que falta para ela subir. `rows` vem da rank_board_rows. */
export function rankMessage(rows: RankRow[], isPast = false): string | null {
  const me = rows.find((r) => r.is_me);
  if (!me) return isPast ? 'Você não pontuou neste mês.' : `Treine ${RANK_RULES.minMinutes} minutos hoje e entre na disputa.`;
  if (me.place === 1) return isPast ? 'Você fechou o mês na liderança!' : 'Você está na liderança. Segura essa coroa!';
  const rival = isPast ? null : nextRival(rows);
  if (!rival) return null;
  return `${rival.gap === 1 ? 'Falta 1 ponto' : `Faltam ${formatPoints(rival.gap)} pontos`} para passar ${rival.name}.`;
}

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
  indicacao: {
    emoji: '🤝',
    label: 'Trouxe um amigo',
    how: `Quem trouxer alguém que crie a conta e treine em ${REFERRAL_DAYS} dias`,
    podium: false,
  },
};

/** Medalhas juntas por tipo, na ordem em que o app as mostra. */
export function groupMedals(medals: RankMedal[]): { kind: MedalKind; items: RankMedal[] }[] {
  return (Object.keys(MEDALS) as MedalKind[])
    .map((kind) => ({ kind, items: medals.filter((m) => m.kind === kind) }))
    .filter((g) => g.items.length);
}

/** Há quanto tempo a pessoa usa o app, a partir do mês em que criou a conta. */
export function timeInApp(since: string, now = new Date()): { value: string; unit: string } {
  const months = (day: string) => Number(day.slice(0, 4)) * 12 + Number(day.slice(5, 7));
  const total = Math.max(0, months(season(0, now)) - months(since));
  if (total === 0) return { value: 'Novo', unit: 'neste mês' };
  if (total < 12) return { value: String(total), unit: total === 1 ? 'mês' : 'meses' };
  const years = Math.floor(total / 12);
  return { value: String(years), unit: years === 1 ? 'ano' : 'anos' };
}

/** Quantas pessoas vieram pelo link. Nulo quando ninguém veio ainda. */
export function referralStatus({ waiting, trained }: { waiting: number; trained: number }): string | null {
  const parts = [
    trained && (trained === 1 ? '1 amigo já treina com você no app' : `${trained} amigos já treinam com você no app`),
    waiting && (waiting === 1 ? '1 criou a conta e está começando' : `${waiting} criaram a conta e estão começando`),
  ].filter(Boolean);
  return parts.length ? `${parts.join(' e ')}.` : null;
}
