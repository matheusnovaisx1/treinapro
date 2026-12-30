import { dayInBrasilia } from '@/lib/utils';

/** "Quem precisa de mim hoje": o que o personal vê ao abrir o app. */

/** Sem treinar a partir de quantos dias o aluno conta como parado. */
export const QUIET_DAYS = 7;
/** Com quantos dias de antecedência avisar que o treino vai vencer. */
export const EXPIRY_NOTICE_DAYS = 7;
/** Sem data de fim, com quantas semanas vale pensar em trocar o treino. */
export const STALE_WEEKS = 8;
/** Depois de uma mensagem do personal, quantos dias esperar para sugerir outra. */
const MESSAGE_REST_DAYS = 7;

type Loads = Record<string, { weight?: string } | null> | null;

export type TodayStudent = {
  id: string;
  profileId: string;
  name: string;
  avatar: string | null;
  /** Quando virou aluno deste personal. */
  since: string;
  lastWorkoutAt: string | null;
  /** Treinos ativos. */
  workouts: { id: string; name: string; is_extra: boolean; start_date: string | null; end_date: string | null; created_at: string }[];
  /** Treinos concluídos, do mais novo ao mais antigo. Só é preciso para quem treinou hoje ou ontem. */
  logs: { completed_at: string; loads: Loads }[];
  /** Dias dos treinos, para achar o nome do exercício do recorde. */
  days: { exercises?: { exercise_id: string; name?: string }[] }[];
  /** Última mensagem que o personal mandou para ele. */
  lastMessageAt: string | null;
};

export type TodayItem = {
  kind: 'sem-treino' | 'vence' | 'parado' | 'recorde' | 'treinou';
  studentId: string;
  profileId: string;
  name: string;
  avatar: string | null;
  text: string;
  /** Mensagem pronta; nula quando o personal já falou com o aluno há pouco. */
  message: string | null;
  /** Ação que resolve o caso, além da mensagem. */
  action: { label: string; href: string } | null;
};

const dayNumber = (day: string) => Date.parse(`${day}T00:00:00Z`) / 86_400_000;
const firstName = (name: string) => name.trim().split(/\s+/)[0];
const weightOf = (entry: { weight?: string } | null | undefined) => {
  const w = parseFloat(String(entry?.weight ?? '').replace(',', '.'));
  return w > 0 ? w : null;
};

const WEEKDAYS = ['no domingo', 'na segunda', 'na terça', 'na quarta', 'na quinta', 'na sexta', 'no sábado'];

/** "hoje", "amanhã", "na sexta" ou "em 05/01". */
function dueLabel(day: string, today: string) {
  const diff = dayNumber(day) - dayNumber(today);
  if (diff === 0) return 'hoje';
  if (diff === 1) return 'amanhã';
  if (diff < 7) return WEEKDAYS[new Date(`${day}T00:00:00Z`).getUTCDay()];
  return `em ${day.slice(5).split('-').reverse().join('/')}`;
}

/** Maior carga batida no dia, comparada com tudo o que veio antes dele. */
export function dayRecord(logs: TodayStudent['logs'], day: string): { exerciseId: string; weight: number } | null {
  const before = new Map<string, number>();
  const onDay = new Map<string, number>();
  for (const log of logs) {
    const logDay = dayInBrasilia(log.completed_at);
    if (logDay > day) continue;
    const target = logDay === day ? onDay : before;
    for (const [id, entry] of Object.entries(log.loads ?? {})) {
      const w = weightOf(entry);
      if (w !== null) target.set(id, Math.max(target.get(id) ?? 0, w));
    }
  }
  let top: { exerciseId: string; weight: number; gain: number } | null = null;
  for (const [exerciseId, weight] of onDay) {
    const prev = before.get(exerciseId);
    // A primeira carga anotada não é recorde: não havia com o que comparar.
    if (prev === undefined || weight <= prev) continue;
    const gain = weight / prev;
    if (!top || gain > top.gain) top = { exerciseId, weight, gain };
  }
  return top && { exerciseId: top.exerciseId, weight: top.weight };
}

function exerciseName(student: TodayStudent, exerciseId: string): string | null {
  return student.days.flatMap((d) => d.exercises ?? []).find((e) => e.exercise_id === exerciseId && e.name)?.name ?? null;
}

function itemFor(s: TodayStudent, today: string): (TodayItem & { order: number }) | null {
  const base = { studentId: s.id, profileId: s.profileId, name: s.name, avatar: s.avatar };
  const name = firstName(s.name);
  const profileHref = `/personal/alunos/${s.id}`;
  const messagedDay = s.lastMessageAt ? dayInBrasilia(s.lastMessageAt) : null;
  const recentlyMessaged = messagedDay !== null && dayNumber(today) - dayNumber(messagedDay) < MESSAGE_REST_DAYS;

  if (!s.workouts.length) {
    return {
      ...base,
      kind: 'sem-treino',
      text: 'Espera você montar o treino',
      message: null,
      action: { label: 'Montar treino', href: `${profileHref}/treino/novo` },
      order: 0,
    };
  }

  const lastDay = s.lastWorkoutAt ? dayInBrasilia(s.lastWorkoutAt) : null;
  const idle = lastDay ? dayNumber(today) - dayNumber(lastDay) : null;

  // Treino para vencer: fica na lista até ser trocado, mesmo depois da mensagem.
  // Quem está parado precisa antes de um oi do que de um treino novo.
  // Quem nunca treinou só conta como parado uma semana depois de receber o treino.
  const newest = [s.since, ...s.workouts.map((w) => w.created_at)].map((d) => dayNumber(dayInBrasilia(d)));
  const stopped = (idle ?? dayNumber(today) - Math.max(...newest)) >= QUIET_DAYS;
  const routine = s.workouts.filter((w) => !w.is_extra).sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
  if (routine && !stopped) {
    const action = { label: 'Novo treino', href: `${profileHref}/treino/novo` };
    if (routine.end_date) {
      const left = dayNumber(routine.end_date) - dayNumber(today);
      if (left <= EXPIRY_NOTICE_DAYS) {
        const due = dueLabel(routine.end_date, today);
        return {
          ...base,
          kind: 'vence',
          text: left < 0 ? 'O treino já venceu' : `O treino vence ${due}`,
          message: recentlyMessaged
            ? null
            : `Oi, ${name}! Seu treino ${left < 0 ? 'atual já venceu' : `atual vence ${due}`} e quero preparar o próximo. O que você mais gostou e o que quer mudar?`,
          action,
          order: 100 + left,
        };
      }
    } else {
      const started = routine.start_date ?? dayInBrasilia(routine.created_at);
      const weeks = Math.floor((dayNumber(today) - dayNumber(started)) / 7);
      if (weeks >= STALE_WEEKS && !recentlyMessaged) {
        return {
          ...base,
          kind: 'vence',
          text: `Mesmo treino há ${weeks} semanas`,
          message: `Oi, ${name}! Você já está há ${weeks} semanas no mesmo treino e quero preparar o próximo. O que você mais gostou e o que quer mudar?`,
          action,
          order: 200,
        };
      }
    }
  }

  if (stopped) {
    if (recentlyMessaged) return null;
    return {
      ...base,
      kind: 'parado',
      text: idle === null ? 'Ainda não fez o primeiro treino' : `Sem treinar há ${idle} dias`,
      message:
        idle === null
          ? `Oi, ${name}! Seu treino já está no app. Quer ajuda para começar?`
          : `Oi, ${name}! Senti sua falta nos treinos. Está tudo bem? Se precisar, a gente ajusta o treino para caber na sua semana.`,
      action: null,
      // Quem parou há menos tempo é mais fácil de trazer de volta.
      order: 300 + Math.min(idle ?? 0, 5000) / 100,
    };
  }

  if (idle !== null && idle <= 1 && lastDay) {
    if (s.lastMessageAt && s.lastWorkoutAt && s.lastMessageAt > s.lastWorkoutAt) return null;
    const when = idle <= 0 ? 'hoje' : 'ontem';
    const record = dayRecord(s.logs, lastDay);
    if (record) {
      const exercise = exerciseName(s, record.exerciseId);
      const kg = `${record.weight.toLocaleString('pt-BR')} kg`;
      return {
        ...base,
        kind: 'recorde',
        text: `Bateu recorde ${when}: ${kg}${exercise ? ` em ${exercise}` : ''}`,
        message: `Parabéns pelo recorde, ${name}! ${kg}${exercise ? ` em ${exercise}` : ''} é resultado do seu esforço. Continue assim!`,
        action: null,
        order: 400 + idle,
      };
    }
    return {
      ...base,
      kind: 'treinou',
      text: `Treinou ${when}`,
      message: `Boa, ${name}! Vi que você treinou ${when}. Como foi?`,
      action: null,
      order: 500 + idle,
    };
  }

  return null;
}

/** Um item por aluno, do mais urgente ao menos. Quem está em dia fica de fora. */
export function todayItems(students: TodayStudent[], now = new Date()): TodayItem[] {
  const today = dayInBrasilia(now);
  return students
    .flatMap((s) => itemFor(s, today) ?? [])
    .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, 'pt-BR'))
    .map(({ order: _, ...item }) => item);
}

/** Concluiu um treino hoje ou ontem. */
export function trainedLately(lastWorkoutAt: string | null, now = new Date()) {
  return lastWorkoutAt !== null && dayNumber(dayInBrasilia(now)) - dayNumber(dayInBrasilia(lastWorkoutAt)) <= 1;
}
