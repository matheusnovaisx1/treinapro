// Torcida entre amigos (ver migration 046). As reações são as mesmas do check da
// tabela rank_cheers; se mudar aqui, mude lá também.
import type { PushPayload } from '@/lib/push';
import type { CheerKind, Database } from '@/lib/supabase/database.types';
import { dayInBrasilia } from '@/lib/utils';

export type FriendWorkout = Database['public']['Functions']['rank_friends_recent']['Returns'][number];
export type Cheer = Database['public']['Functions']['rank_cheers_mine']['Returns'][number];

export const CHEERS: Record<CheerKind, { emoji: string; label: string }> = {
  fogo: { emoji: '🔥', label: 'Tá pegando fogo' },
  forca: { emoji: '💪', label: 'Que força' },
  palmas: { emoji: '👏', label: 'Mandou bem' },
  foguete: { emoji: '🚀', label: 'Voando' },
};

export const CHEER_KINDS = Object.keys(CHEERS) as CheerKind[];

/** "hoje", "ontem" ou o dia da semana. `day` é uma data sem hora, já no dia de Brasília. */
export function trainedWhen(day: string, now = new Date()): string {
  const ago = Math.round((Date.parse(dayInBrasilia(now)) - Date.parse(day)) / 86_400_000);
  if (ago <= 0) return 'hoje';
  if (ago === 1) return 'ontem';
  const weekday = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', timeZone: 'UTC' }).format(new Date(day));
  return `${/^(sábado|domingo)/.test(weekday) ? 'no' : 'na'} ${weekday.replace('-feira', '')}`;
}

/** "treino de hoje", "treino de sábado". */
function workoutOf(day: string, now: Date) {
  return `treino de ${trainedWhen(day, now).replace(/^n[ao] /, '')}`;
}

/** Título e frase do aviso no Início. Só entram as que a pessoa ainda não viu. */
export function cheerSummary(cheers: Cheer[], now = new Date()): { emoji: string; title: string; text: string } | null {
  const fresh = cheers.filter((c) => !c.seen);
  if (!fresh.length) return null;
  const [first] = fresh;
  const others = new Set(fresh.map((c) => c.display_name)).size - 1;
  return {
    emoji: CHEERS[first.kind].emoji,
    title: others > 0 ? `${first.display_name} e mais ${others} torceram` : `${first.display_name} torceu por você`,
    text: others > 0 ? 'Veja quem gostou dos seus treinos.' : `Pelo seu ${workoutOf(first.day, now)}.`,
  };
}

/** "Mandou bem! Pelo treino de hoje" */
export function cheerText(cheer: Pick<Cheer, 'kind' | 'day'>, now = new Date()): string {
  return `${CHEERS[cheer.kind].label}! Pelo ${workoutOf(cheer.day, now)}`;
}

export function cheerNotice(name: string, day: string, now = new Date()): PushPayload {
  return { title: `${name} torceu por você!`, body: `Pelo seu ${workoutOf(day, now)}. Toque para ver.`, url: '/aluno/amigos' };
}

export function friendWorkoutText(w: Pick<FriendWorkout, 'day' | 'minutes'>, now = new Date()): string {
  return `Treinou ${trainedWhen(w.day, now)} · ${w.minutes} min`;
}
