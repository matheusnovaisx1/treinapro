import { describe, expect, it } from 'vitest';
import { dayRecord, todayItems, type TodayStudent } from './today';

const now = new Date('2026-12-30T15:00:00Z'); // quarta-feira
const ago = (days: number) => new Date(now.getTime() - days * 86_400_000).toISOString();
const workout = (over: Partial<TodayStudent['workouts'][number]> = {}) => ({
  id: 'w', name: 'Rotina', is_extra: false, start_date: null, end_date: null, created_at: ago(20), ...over,
});
const student = (over: Partial<TodayStudent> = {}): TodayStudent => ({
  id: 's', profileId: 'p', name: 'Ana Souza', avatar: null, since: ago(60), lastWorkoutAt: ago(3),
  workouts: [workout()], logs: [], lastMessageAt: null,
  days: [{ exercises: [{ exercise_id: 'sup', name: 'Supino reto' }] }], ...over,
});
const one = (over: Partial<TodayStudent>) => todayItems([student(over)], now)[0];

describe('todayItems', () => {
  it('deixa de fora quem está em dia', () => {
    expect(todayItems([student()], now)).toEqual([]);
  });

  it('mostra quem espera o treino, sem mensagem', () => {
    expect(one({ workouts: [] })).toMatchObject({ kind: 'sem-treino', message: null, action: { href: '/personal/alunos/s/treino/novo' } });
  });

  it('mostra quem parou só a partir de 7 dias', () => {
    expect(one({ lastWorkoutAt: ago(6) })).toBeUndefined();
    expect(one({ lastWorkoutAt: ago(7) })).toMatchObject({ kind: 'parado', text: 'Sem treinar há 7 dias' });
  });

  it('dá uma semana para quem acabou de entrar ou de receber o treino', () => {
    expect(one({ lastWorkoutAt: null, since: ago(3) })).toBeUndefined();
    expect(one({ lastWorkoutAt: null, workouts: [workout({ created_at: ago(1) })] })).toBeUndefined();
    expect(one({ lastWorkoutAt: null, since: ago(8) })?.text).toBe('Ainda não fez o primeiro treino');
  });

  it('depois da mensagem, espera uma semana para sugerir outra', () => {
    expect(one({ lastWorkoutAt: ago(12), lastMessageAt: ago(2) })).toBeUndefined();
    expect(one({ lastWorkoutAt: ago(12), lastMessageAt: ago(7) })?.kind).toBe('parado');
  });

  it('avisa do treino que vence em até 7 dias ou já venceu', () => {
    const due = (end_date: string, over = {}) => one({ workouts: [workout({ end_date })], ...over });
    expect(due('2027-01-07')).toBeUndefined();
    expect(due('2027-01-06')?.text).toBe('O treino vence em 06/01');
    expect(due('2027-01-01')?.text).toBe('O treino vence na sexta');
    expect(due('2026-12-30')?.text).toBe('O treino vence hoje');
    expect(due('2026-12-20')?.text).toBe('O treino já venceu');
    // Continua na lista até ser trocado, mas sem repetir a mensagem.
    expect(due('2027-01-01', { lastMessageAt: ago(1) })).toMatchObject({ kind: 'vence', message: null });
  });

  it('sem data de fim, avisa depois de 8 semanas', () => {
    expect(one({ workouts: [workout({ created_at: ago(55) })] })).toBeUndefined();
    expect(one({ workouts: [workout({ created_at: ago(57) })] })?.text).toBe('Mesmo treino há 8 semanas');
  });

  it('quem parou aparece como parado, mesmo com treino vencido', () => {
    expect(one({ lastWorkoutAt: ago(10), workouts: [workout({ end_date: '2026-12-01' })] })?.kind).toBe('parado');
  });

  it('treino extra não conta como rotina para vencer', () => {
    expect(one({ workouts: [workout(), workout({ is_extra: true, end_date: '2026-12-31', created_at: ago(1) })] })).toBeUndefined();
  });

  it('mostra quem treinou e o recorde com o nome do exercício', () => {
    expect(one({ lastWorkoutAt: ago(1) })?.text).toBe('Treinou ontem');
    const logs = [
      { completed_at: ago(0), loads: { sup: { weight: '42,5' } } },
      { completed_at: ago(4), loads: { sup: { weight: '40' } } },
    ];
    expect(one({ lastWorkoutAt: ago(0), logs })).toMatchObject({ kind: 'recorde', text: 'Bateu recorde hoje: 42,5 kg em Supino reto' });
    // Já falou com ele depois do treino.
    expect(one({ lastWorkoutAt: ago(1), lastMessageAt: ago(0.5) })).toBeUndefined();
  });

  it('ordena por urgência', () => {
    const list = [
      student({ id: 'treinou', lastWorkoutAt: ago(0) }),
      student({ id: 'parado20', lastWorkoutAt: ago(20) }),
      student({ id: 'parado8', lastWorkoutAt: ago(8) }),
      student({ id: 'vence', workouts: [workout({ end_date: '2027-01-02' })] }),
      student({ id: 'sem', workouts: [] }),
    ];
    expect(todayItems(list, now).map((i) => i.studentId)).toEqual(['sem', 'vence', 'parado8', 'parado20', 'treinou']);
  });
});

describe('dayRecord', () => {
  it('a primeira carga anotada não é recorde', () => {
    expect(dayRecord([{ completed_at: ago(0), loads: { sup: { weight: '40' } } }], '2026-12-30')).toBeNull();
  });
  it('escolhe a maior evolução', () => {
    const logs = [
      { completed_at: ago(0), loads: { a: { weight: '101' }, b: { weight: '12' } } },
      { completed_at: ago(3), loads: { a: { weight: '100' }, b: { weight: '10' } } },
    ];
    expect(dayRecord(logs, '2026-12-30')).toEqual({ exerciseId: 'b', weight: 12 });
  });
});
