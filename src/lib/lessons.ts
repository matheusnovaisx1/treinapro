// Agenda de aulas (ver migration 035). Dias e horas são sempre os de Brasília.
import type { PushPayload } from '@/lib/push';
import { dayInBrasilia, plural } from '@/lib/utils';

export type LessonStatus = 'marcada' | 'confirmada' | 'remarcar' | 'cancelada';

export type Lesson = {
  id: string;
  personal_id: string;
  student_id: string;
  series_id: string | null;
  starts_at: string;
  minutes: number;
  place: string | null;
  status: LessonStatus;
  proposed_at: string | null;
  note: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
};

export type LessonWithStudent = Lesson & { student: { name: string; avatar: string | null } };

const DAY = 86_400_000;
const WEEKDAYS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
export const WEEKDAY_SHORT = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

export const DURATIONS = [30, 45, 50, 60, 75, 90, 120];
export const REPEAT_WEEKS = [
  { weeks: 4, label: 'Por 4 semanas' },
  { weeks: 12, label: 'Por 3 meses' },
  { weeks: 26, label: 'Por 6 meses' },
];

export function addDays(day: string, n: number) {
  return new Date(Date.parse(`${day}T12:00:00Z`) + n * DAY).toISOString().slice(0, 10);
}

/** 0 é domingo. */
export function weekdayOf(day: string) {
  return new Date(`${day}T12:00:00Z`).getUTCDay();
}

/** Segunda-feira da semana do dia. */
export function mondayOf(day: string) {
  return addDays(day, -((weekdayOf(day) + 6) % 7));
}

export function isDay(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !isNaN(Date.parse(value)) && addDays(value, 0) === value;
}

/** Instante do começo do dia em Brasília, para filtrar no banco. O país não tem mais horário de verão. */
export function dayStart(day: string) {
  return `${day}T00:00:00-03:00`;
}

/** "07:00", no fuso de Brasília. */
export function timeInBrasilia(date: string | Date) {
  return new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(date));
}

/** "hoje", "amanhã" ou "seg, 04/01". */
export function dayLabel(day: string, today: string) {
  if (day === today) return 'hoje';
  if (day === addDays(today, 1)) return 'amanhã';
  return `${WEEKDAY_SHORT[weekdayOf(day)]}, ${day.slice(8)}/${day.slice(5, 7)}`;
}

/** "hoje às 18:00", "seg, 04/01 às 07:00". */
export function lessonWhen(startsAt: string, now: Date = new Date()) {
  return `${dayLabel(dayInBrasilia(startsAt), dayInBrasilia(now))} às ${timeInBrasilia(startsAt)}`;
}

export function capitalize(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Dias da repetição: os dias da semana escolhidos, do primeiro dia até completar as semanas. */
export function repeatDays(first: string, weekdays: number[], weeks: number) {
  const days = Array.from({ length: weeks * 7 }, (_, i) => addDays(first, i));
  return days.filter((d) => weekdays.includes(weekdayOf(d)));
}

/** "segunda", "segunda e quarta", "segunda, quarta e sexta", começando na segunda. */
export function weekdayList(weekdays: number[]) {
  const names = [...new Set(weekdays)].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((d) => WEEKDAYS[d]);
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}` : (names[0] ?? '');
}

type Slot = Pick<Lesson, 'starts_at' | 'minutes'>;

/** Aulas que ocupam o mesmo horário de alguma das novas. */
export function overlapping<T extends Slot>(existing: T[], days: string[], time: string, minutes: number): T[] {
  const starts = days.map((d) => Date.parse(`${d}T${time}:00-03:00`));
  return existing.filter((l) => {
    const from = Date.parse(l.starts_at);
    return starts.some((s) => s < from + l.minutes * 60_000 && from < s + minutes * 60_000);
  });
}

/** Junta as aulas marcadas na mesma ação, para o aluno confirmar de uma vez. */
export function groupToConfirm<T extends Lesson>(lessons: T[]): T[][] {
  const groups = new Map<string, T[]>();
  for (const l of lessons) {
    if (l.status !== 'marcada') continue;
    const key = l.series_id ? `${l.series_id}:${timeInBrasilia(l.starts_at)}` : l.id;
    groups.set(key, [...(groups.get(key) ?? []), l]);
  }
  return [...groups.values()];
}

/** "Seg, 04/01 às 07:00" ou "Toda segunda e quarta às 07:00, até 24/03". */
export function groupTitle(group: Lesson[], now: Date = new Date()) {
  if (group.length === 1) return capitalize(lessonWhen(group[0].starts_at, now));
  const days = group.map((l) => dayInBrasilia(l.starts_at)).sort();
  const last = days[days.length - 1];
  return `${capitalize(weekdayList(days.map(weekdayOf)))} às ${timeInBrasilia(group[0].starts_at)}, até ${last.slice(8)}/${last.slice(5, 7)}`;
}

/** Maior updated_at, sem passar por Date: o banco guarda microssegundos. */
export function newestSeen(lessons: Pick<Lesson, 'updated_at'>[]) {
  return lessons.reduce((max, l) => (Date.parse(l.updated_at) > Date.parse(max) || (Date.parse(l.updated_at) === Date.parse(max) && l.updated_at > max) ? l.updated_at : max), lessons[0].updated_at);
}

export function lessonError(message: string | undefined) {
  if (message?.includes('PAST')) return 'Escolha um horário que ainda não passou.';
  if (message?.includes('CHANGED')) return 'Esta aula mudou agora há pouco. Veja como ficou.';
  if (message?.includes('NOT_AUTHORIZED')) return 'Esta aula não está mais na sua agenda.';
  return 'Verifique sua internet e tente de novo.';
}

const firstName = (name: string | null | undefined, fallback: string) => name?.trim().split(/\s+/)[0] || fallback;

/**
 * Aviso no celular do outro lado sobre o que acabou de mudar. `lesson` é a primeira
 * das `count` aulas mudadas na mesma ação.
 */
export function lessonNotice(
  lesson: Pick<Lesson, 'status' | 'starts_at' | 'proposed_at' | 'created_at' | 'updated_at'>,
  count: number,
  from: 'personal' | 'aluno',
  name: string | null | undefined,
  now: Date = new Date()
): PushPayload | null {
  const when = lessonWhen(lesson.starts_at, now);
  if (from === 'aluno') {
    const who = firstName(name, 'Seu aluno');
    const url = '/personal/agenda';
    if (lesson.status === 'confirmada') {
      return { title: count > 1 ? `${who} confirmou ${count} aulas` : `${who} confirmou a aula`, body: count > 1 ? `A primeira é ${when}.` : `${capitalize(when)}.`, url };
    }
    if (lesson.status === 'remarcar') {
      return {
        title: `${who} pediu para remarcar`,
        body: lesson.proposed_at ? `De ${when} para ${lessonWhen(lesson.proposed_at, now)}.` : `Aula de ${when}.`,
        url,
      };
    }
    return null;
  }
  const who = firstName(name, 'Seu personal');
  const url = '/aluno/agenda';
  if (lesson.status === 'cancelada') {
    return { title: count > 1 ? `${count} aulas canceladas` : 'Aula cancelada', body: `${who} cancelou ${count > 1 ? `as aulas a partir de ${when}` : `a aula de ${when}`}.`, url };
  }
  if (lesson.status === 'confirmada') {
    return { title: 'Aula remarcada', body: `${who} aceitou: ${when}.`, url };
  }
  if (lesson.status === 'marcada') {
    const isNew = lesson.created_at === lesson.updated_at;
    if (count > 1) return { title: isNew ? `${count} aulas marcadas` : 'Suas aulas mudaram', body: `A primeira é ${when}. Toque para confirmar.`, url };
    return { title: isNew ? 'Aula marcada' : 'Sua aula mudou', body: `${capitalize(when)}. Toque para confirmar.`, url };
  }
  return null;
}

/** Lembrete diário, às 9h, da primeira aula das próximas 24 horas. */
export function lessonReminder(lesson: Pick<Lesson, 'status' | 'starts_at' | 'place'>, now: Date = new Date()): PushPayload {
  return {
    title: `Aula ${lessonWhen(lesson.starts_at, now)}`,
    body: lesson.status === 'marcada' ? 'Toque para confirmar.' : lesson.place ? `Local: ${lesson.place}.` : 'Seu personal espera você.',
    url: '/aluno/agenda',
  };
}

export function lessonsSummary(count: number) {
  return count ? plural(count, 'aula') : 'Nenhuma aula';
}
