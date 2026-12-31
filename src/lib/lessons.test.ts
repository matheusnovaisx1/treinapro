import { describe, expect, it } from 'vitest';
import {
  addDays,
  dayLabel,
  groupTitle,
  groupToConfirm,
  isDay,
  lessonNotice,
  lessonReminder,
  lessonWhen,
  mondayOf,
  newestSeen,
  overlapping,
  repeatDays,
  weekdayList,
  type Lesson,
} from './lessons';

// 30/12/2026, quarta, 9h em Brasília.
const NOW = new Date('2026-12-30T12:00:00Z');
const lesson = (over: Partial<Lesson> = {}): Lesson => ({
  id: 'a', personal_id: 'p', student_id: 's', series_id: null, starts_at: '2026-12-31T10:00:00+00:00', minutes: 60, place: null,
  status: 'marcada', proposed_at: null, note: null, updated_by: null,
  created_at: '2026-12-30T12:00:00.123456+00:00', updated_at: '2026-12-30T12:00:00.123456+00:00', ...over,
});

describe('dias e horas', () => {
  it('usa o dia de Brasília perto da meia-noite', () => {
    expect(lessonWhen('2026-12-31T01:30:00Z', NOW)).toBe('hoje às 22:30');
    expect(lessonWhen('2026-12-31T10:00:00Z', NOW)).toBe('amanhã às 07:00');
    expect(lessonWhen('2027-01-04T03:00:00Z', NOW)).toBe('seg, 04/01 às 00:00');
  });
  it('acha a segunda-feira, também no domingo e na virada do ano', () => {
    expect(mondayOf('2026-12-28')).toBe('2026-12-28');
    expect(mondayOf('2027-01-03')).toBe('2026-12-28');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(dayLabel('2027-01-01', '2026-12-31')).toBe('amanhã');
  });
  it('recusa dia inválido na URL', () => {
    expect(isDay('2026-12-30')).toBe(true);
    for (const bad of ['2026-02-30', '2026-13-01', 'hoje', undefined, ['2026-12-30']]) expect(isDay(bad)).toBe(false);
  });
});

describe('repetição', () => {
  it('marca os dias escolhidos pelo número de semanas', () => {
    expect(repeatDays('2026-12-30', [3, 1], 2)).toEqual(['2026-12-30', '2027-01-04', '2027-01-06', '2027-01-11']);
    // Todos os dias por 6 meses ainda cabe no limite do banco.
    expect(repeatDays('2026-12-30', [0, 1, 2, 3, 4, 5, 6], 26).length).toBeLessThanOrEqual(200);
  });
  it('escreve os dias em ordem', () => {
    expect(weekdayList([5, 1, 3, 1])).toBe('segunda, quarta e sexta');
    expect(weekdayList([0, 6])).toBe('sábado e domingo');
  });
});

describe('overlapping', () => {
  it('encostar não é conflito, sobrepor é', () => {
    const existing = [lesson()]; // 07:00 às 08:00
    expect(overlapping(existing, ['2026-12-31'], '08:00', 60)).toHaveLength(0);
    expect(overlapping(existing, ['2026-12-31'], '06:00', 60)).toHaveLength(0);
    expect(overlapping(existing, ['2026-12-30', '2026-12-31'], '07:45', 30)).toHaveLength(1);
  });
});

describe('confirmar de uma vez', () => {
  const a = lesson({ id: 'a', series_id: 'x', starts_at: '2027-01-04T10:00:00+00:00' });
  const b = lesson({ id: 'b', series_id: 'x', starts_at: '2027-01-06T10:00:00+00:00' });
  it('junta a repetição e separa o que mudou de hora ou já foi respondido', () => {
    const moved = lesson({ id: 'c', series_id: 'x', starts_at: '2027-01-11T12:00:00+00:00' });
    const done = lesson({ id: 'd', series_id: 'x', status: 'confirmada' });
    expect(groupToConfirm([a, b, moved, done]).map((g) => g.map((l) => l.id))).toEqual([['a', 'b'], ['c']]);
    expect(groupTitle([a, b], NOW)).toBe('Segunda e quarta às 07:00, até 06/01');
    expect(groupTitle([a], NOW)).toBe('Seg, 04/01 às 07:00');
  });
  it('não perde os microssegundos do banco', () => {
    const older = lesson({ updated_at: '2026-12-30T12:00:00.123400+00:00' });
    expect(newestSeen([older, lesson()])).toBe('2026-12-30T12:00:00.123456+00:00');
  });
});

describe('avisos', () => {
  it('diz o que mudou para o aluno', () => {
    expect(lessonNotice(lesson(), 1, 'personal', 'Bia Lima', NOW)?.title).toBe('Aula marcada');
    expect(lessonNotice(lesson(), 24, 'personal', 'Bia', NOW)?.title).toBe('24 aulas marcadas');
    expect(lessonNotice(lesson({ updated_at: '2026-12-30T12:05:00+00:00' }), 1, 'personal', 'Bia', NOW)?.title).toBe('Sua aula mudou');
    expect(lessonNotice(lesson({ status: 'cancelada' }), 1, 'personal', 'Bia Lima', NOW)?.body).toBe('Bia cancelou a aula de amanhã às 07:00.');
  });
  it('diz ao personal o que o aluno respondeu, sem mostrar o recado na tela bloqueada', () => {
    const asked = lesson({ status: 'remarcar', proposed_at: '2027-01-04T11:00:00Z', note: 'consulta médica' });
    const notice = lessonNotice(asked, 1, 'aluno', 'Ana Souza', NOW);
    expect(notice).toMatchObject({ title: 'Ana pediu para remarcar', body: 'De amanhã às 07:00 para seg, 04/01 às 08:00.', url: '/personal/agenda' });
    expect(JSON.stringify(notice)).not.toContain('médica');
  });
  it('lembra da aula com o dia certo', () => {
    expect(lessonReminder(lesson({ status: 'confirmada', place: 'Parque' }), NOW)).toMatchObject({ title: 'Aula amanhã às 07:00', body: 'Local: Parque.' });
  });
});
