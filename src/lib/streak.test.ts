import { describe, expect, it } from 'vitest';
import { computeStreak, streakMessage, trainedDays } from './streak';

const TODAY = '2026-12-29';
const ago = (n: number) => new Date(Date.parse(`${TODAY}T00:00:00Z`) - n * 86_400_000).toISOString().slice(0, 10);
const streak = (...daysAgo: number[]) => computeStreak(daysAgo.map(ago), TODAY);

describe('computeStreak', () => {
  it('começa zerada', () => {
    expect(streak()).toMatchObject({ current: 0, best: 0, start: null, lastChance: false, shouldRest: false });
  });

  it('conta os dias treinados, sem repetir o mesmo dia', () => {
    expect(streak(0, 0, 1, 2)).toMatchObject({ current: 3, best: 3, start: ago(2), trainedToday: true });
  });

  it('até 2 dias de descanso não quebram e não somam', () => {
    expect(streak(0, 3, 5).current).toBe(3);
  });

  it('3 dias parados quebram', () => {
    expect(streak(0, 4, 5)).toMatchObject({ current: 1, best: 2, start: ago(0) });
  });

  it('treinar segunda, quarta e sexta mantém a sequência por semanas', () => {
    expect(streak(1, 4, 6, 8, 11, 13, 15).current).toBe(7);
  });

  it('avisa só no último dia possível', () => {
    expect(streak(2).lastChance).toBe(false);
    expect(streak(3)).toMatchObject({ current: 1, lastChance: true });
    expect(streak(4)).toMatchObject({ current: 0, best: 1, lastChance: false, start: null });
  });

  it('guarda o recorde depois que a sequência acaba', () => {
    expect(streak(10, 11, 12, 13)).toMatchObject({ current: 0, best: 4 });
  });

  it('sugere descanso depois de 6 dias sem folga, e para de sugerir quando a pessoa folga', () => {
    expect(streak(0, 1, 2, 3, 4).shouldRest).toBe(false);
    expect(streak(0, 1, 2, 3, 4, 5).shouldRest).toBe(true);
    expect(streak(2, 3, 4, 5, 6, 7).shouldRest).toBe(false);
  });

  it('atravessa a virada do ano', () => {
    expect(computeStreak(['2026-12-31', '2027-01-01'], '2027-01-02').current).toBe(2);
  });
});

describe('streakMessage', () => {
  it('nunca pede treino a quem precisa descansar', () => {
    expect(streakMessage(streak(1, 2, 3, 4, 5, 6))).toContain('Pode descansar hoje');
  });
  it('avisa quando a sequência acaba hoje', () => {
    expect(streakMessage(streak(3))).toContain('não perder');
  });
  it('lembra o recorde de quem parou', () => {
    expect(streakMessage(streak(10, 11, 12))).toContain('recorde é de 3 dias');
  });
});

describe('trainedDays', () => {
  const at = (start: string, end: string) => ({ started_at: `2026-12-29T${start}:00-03:00`, ended_at: `2026-12-29T${end}:00-03:00` });

  it('usa o dia de Brasília do treino concluído', () => {
    expect(trainedDays([{ completed_at: '2026-12-29T01:30:00Z' }])).toEqual(['2026-12-28']);
  });

  it('exige 20 minutos somados no rank', () => {
    expect(trainedDays(null, [at('10:00', '10:12')])).toEqual([]);
    expect(trainedDays(null, [at('10:00', '10:12'), at('18:00', '18:08')])).toEqual([TODAY]);
    expect(trainedDays(null, [at('10:00', '10:12')], [{ day: TODAY, minutes: 8 }])).toEqual([TODAY]);
  });

  it('não soma duas vezes horários sobrepostos', () => {
    expect(trainedDays(null, [at('10:00', '10:12'), at('10:02', '10:14'), at('10:03', '10:05')])).toEqual([]);
  });

  it('aceita falta de dados', () => {
    expect(trainedDays(null, null, null)).toEqual([]);
  });
});
