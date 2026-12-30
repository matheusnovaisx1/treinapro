import type { PushPayload } from '@/lib/push';
import { MAX_REST_DAYS, type Streak } from '@/lib/streak';
import { plural } from '@/lib/utils';

/**
 * Lembrete do dia para uma pessoa, ou nulo para não incomodar.
 *   1. A sequência acaba hoje.
 *   2. Falta pouco para liderar um desafio, menos para quem precisa de folga.
 *   3. Quem está sem sequência recebe um convite por semana, na segunda.
 * Quem está em dia, treinando ou descansando, não recebe nada.
 */
export function pickReminder(
  streak: Streak,
  challenge: { name: string; gap: number } | undefined,
  today: string
): PushPayload | null {
  if (streak.lastChance) {
    return {
      title: streak.current > 1 ? `🔥 Sua sequência de ${streak.current} dias acaba hoje` : 'Bora continuar? 💪',
      body:
        streak.current > 1
          ? 'Treine hoje para não perder.'
          : `Seu último treino foi há ${MAX_REST_DAYS + 1} dias. Treine hoje e siga em frente.`,
      url: '/aluno/dashboard',
    };
  }
  if (challenge && !streak.shouldRest) {
    return {
      title: '🏆 Você está quase no topo!',
      body: `Falta${challenge.gap > 1 ? 'm' : ''} ${plural(challenge.gap, 'treino')} para assumir o 1º lugar em "${challenge.name}".`,
      url: '/aluno/desafios',
    };
  }
  const isMonday = new Date(`${today}T12:00:00Z`).getUTCDay() === 1;
  if (!streak.current && isMonday) {
    return {
      title: 'Semana nova, bora treinar? 💪',
      body: 'Um treino hoje já começa uma nova sequência.',
      url: '/aluno/dashboard',
    };
  }
  return null;
}
