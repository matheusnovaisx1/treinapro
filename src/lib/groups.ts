// Grupos com meta da semana. As regras que valem são as do banco
// (supabase/migrations/023_rank_grupos.sql); se mudar um número aqui, mude lá também.

export const GROUP_KINDS = {
  academia: { emoji: '🏋️', label: 'Academia' },
  trabalho: { emoji: '💼', label: 'Trabalho' },
  familia: { emoji: '🏡', label: 'Família' },
  amigos: { emoji: '🤝', label: 'Amigos' },
} as const;

/** Arquivos dos stories de grupo, na pasta de cada pessoa (migration 047). */
export const STORY_BUCKET = 'rank-group-stories';

export type GroupKind = keyof typeof GROUP_KINDS;

export const GROUP_RULES = { maxGroups: 10, maxMembers: 100, maxDaysPerPerson: 5, defaultGoal: 3 } as const;

export type GroupSummary = {
  id: string;
  name: string;
  kind: GroupKind;
  goal_days: number;
  is_owner: boolean;
  members: number;
  my_days: number;
  my_goal: number; // menor que goal_days para quem entrou no meio da semana
  team_days: number;
  team_goal: number;
};

export type GroupMember = { id: string; display_name: string; is_owner: boolean; is_me: boolean; days: number; goal: number };

/** Cookie que guarda o convite de grupo enquanto a pessoa cria a conta ou entra. */
export const GROUP_COOKIE = 'tp_grupo';

/** Quanto da meta o grupo já fez, de 0 a 100. Só chega a 100 com a meta batida. */
export function goalPercent(done: number, goal: number): number {
  if (goal <= 0) return 0;
  return done >= goal ? 100 : Math.floor((done / goal) * 100);
}

const treinos = (n: number) => (n === 1 ? '1 treino' : `${n} treinos`);

/** O recado do desafio: primeiro o que falta para a pessoa, depois para o grupo. */
export function groupMessage(g: Pick<GroupSummary, 'my_days' | 'my_goal' | 'team_days' | 'team_goal'>, daysLeft: number): string {
  if (g.team_days >= g.team_goal) return 'Meta batida! O grupo mandou bem nesta semana.';
  const team = g.team_goal - g.team_days;
  const mine = g.my_goal - g.my_days;
  if (mine <= 0) return `Sua parte está feita. ${team === 1 ? 'Falta' : 'Faltam'} ${treinos(team)} para o grupo.`;
  const last = daysLeft === 1 ? ' Hoje é o último dia!' : '';
  return `${mine === 1 ? 'Falta' : 'Faltam'} ${treinos(mine)} para você fazer sua parte.${last}`;
}

const ERRORS: Record<string, string> = {
  INVALID_MEMBER: "Essa pessoa já é admin ou saiu do grupo. Atualize a lista.",
  INVITE_UNAVAILABLE: "Este convite não está mais disponível. Atualize a lista.",
  NOT_PARTICIPANT: 'Entre no rank primeiro.',
  TOO_MANY_GROUPS: `Você já está em ${GROUP_RULES.maxGroups} grupos. Saia de um para entrar em outro.`,
  GROUP_FULL: `Este grupo já tem ${GROUP_RULES.maxMembers} pessoas.`,
  INVALID_CODE: 'Este convite não vale mais. Peça um link novo.',
  NOT_OWNER: 'Só quem cuida do grupo pode fazer isso.',
};

export function groupError(message: string): string {
  const known = Object.keys(ERRORS).find((code) => message.includes(code));
  return known ? ERRORS[known] : 'Não deu certo. Tente de novo.';
}
