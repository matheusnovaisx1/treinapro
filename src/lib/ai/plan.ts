import { z } from 'zod';
import { plural } from '@/lib/utils';

/**
 * Treino com IA, parte sem rede: o que a pessoa responde, o que é enviado e a conferência
 * do que volta. A IA só escolhe entre exercícios da biblioteca, e os limites de séries,
 * repetições, pausa e carga são aplicados aqui, não confiados a ela.
 */

export const GOALS = {
  hipertrofia: 'Ganhar músculo',
  emagrecimento: 'Emagrecer',
  forca: 'Ficar mais forte',
  condicionamento: 'Ter mais disposição',
} as const;
export const LEVELS = {
  iniciante: 'Nunca treinei ou parei há meses',
  intermediario: 'Treino há mais de 6 meses',
  avancado: 'Treino há mais de 2 anos',
} as const;
export const PLACES = {
  academia: 'Academia',
  halteres: 'Em casa, com halteres',
  casa: 'Em casa, sem equipamento',
} as const;
export const DAYS = [2, 3, 4, 5, 6] as const;
export const MINUTES = [30, 45, 60, 75] as const;
export const FOCUS = {
  equilibrado: 'Corpo todo por igual',
  gluteos: 'Glúteos e pernas',
  superiores: 'Peito, costas e braços',
  abdomen: 'Abdômen',
} as const;

const keys = <T extends object>(o: T) => Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];

export const answersSchema = z.object({
  goal: z.enum(keys(GOALS)),
  level: z.enum(keys(LEVELS)),
  place: z.enum(keys(PLACES)),
  days: z.union(DAYS.map((d) => z.literal(d))),
  minutes: z.union(MINUTES.map((m) => z.literal(m))),
  focus: z.enum(keys(FOCUS)),
});
export type Answers = z.infer<typeof answersSchema>;

export type CatalogItem = { id: string; name: string; category: string | null; muscle_group: string | null; equipment: string | null };

// Peso do corpo que pede barra ou aparelho, e exercícios de outro equipamento que dá para
// fazer sem carga (os mesmos do treino pronto para casa).
const NEEDS_GEAR = ['Barra fixa (pull-up)'];
const BODYWEIGHT_OK = ['Agachamento sumô', 'Elevação pélvica', 'Panturrilha em pé'];
// Pedem banco de musculação.
const NEEDS_BENCH = ['Supino inclinado com halteres', 'Crucifixo reto', 'Pullover com halter'];
// Técnica difícil ou risco maior sem ninguém olhando: fora do treino de quem está começando.
const NOT_FOR_BEGINNERS = [
  'Levantamento terra',
  'Barra fixa (pull-up)',
  'Supino fechado',
  'Desenvolvimento militar com barra',
  'Agachamento livre',
  'Stiff (levantamento romeno)',
  'Remada curvada com barra',
  'Remada alta',
  'Tríceps testa',
  'Supino declinado com barra',
];
export const HOLDS = ['Prancha abdominal', 'Prancha lateral'];

/** O que a IA pode usar para esta pessoa. Cardio fica fora: o montador só tem séries. */
export function catalogFor(answers: Pick<Answers, 'place' | 'level'>, library: CatalogItem[]): CatalogItem[] {
  return library.filter((e) => {
    if (e.category === 'Cardio') return false;
    if (answers.level === 'iniciante' && NOT_FOR_BEGINNERS.includes(e.name)) return false;
    if (answers.place === 'academia') return true;
    const bodyweight = (e.equipment === 'Peso do corpo' && !NEEDS_GEAR.includes(e.name)) || BODYWEIGHT_OK.includes(e.name);
    return bodyweight || (answers.place === 'halteres' && e.equipment === 'Halteres' && !NEEDS_BENCH.includes(e.name));
  });
}

export const planSchema = z.object({
  title: z.string().describe('Nome curto do treino, até 40 letras, sem prometer resultado'),
  summary: z.string().describe('Duas ou três frases: por que este treino combina com as respostas'),
  days: z.array(
    z.object({
      label: z.string().describe('Grupos do dia, como "Peito e tríceps", até 40 letras'),
      exercises: z.array(
        z.object({
          n: z.number().int().describe('Número do exercício na lista'),
          sets: z.number().int(),
          reps: z.string().describe('"12" ou "8-12"; nas pranchas, segundos, como "30"'),
          rest_seconds: z.number().int(),
          tip: z.string().describe('Uma dica curta de execução, até 90 letras, ou vazio'),
        }),
      ),
    }),
  ),
  progression: z.string().describe('Uma ou duas frases: quando e quanto aumentar a carga'),
});
export type RawPlan = z.infer<typeof planSchema>;

export const PLAN_SYSTEM = `Você monta treinos de musculação para adultos saudáveis que treinam sem personal, em português do Brasil.

Como montar:
- Use só exercícios da lista, pelo número. Não invente exercício nem variação.
- Entregue exatamente a quantidade de dias pedida. Não repita exercício no mesmo dia.
- O treino inteiro, contando as pausas, tem que caber no tempo pedido.
- Trabalhe o corpo todo na semana e dê pelo menos um dia de folga antes de repetir um grupo muscular. Com 2 ou 3 dias, prefira corpo inteiro ou superiores e inferiores.
- Comece cada dia pelos exercícios que usam mais músculos.
- Para quem está começando: volume baixo, 10 a 15 repetições, exercícios guiados.
- A prioridade escolhida ganha um pouco mais de séries, sem abandonar o resto.

Como escrever: frases simples, sem termo técnico, sem emoji, tratando a pessoa por "você". Não prometa resultado nem prazo, não fale de doença, dor, dieta ou remédio, e não se apresente como profissional.`;

export function planPrompt(a: Answers, catalog: CatalogItem[]): string {
  return [
    `Objetivo: ${GOALS[a.goal]}`,
    `Experiência: ${LEVELS[a.level]}`,
    `Local: ${PLACES[a.place]}`,
    `Dias por semana: ${a.days}`,
    `Tempo por treino: ${a.minutes} minutos`,
    `Prioridade: ${FOCUS[a.focus]}`,
    '',
    'Exercícios (número; nome; grupo; músculo; equipamento):',
    ...catalog.map((e, i) => [i + 1, e.name, e.category, e.muscle_group, e.equipment].join('; ')),
  ].join('\n');
}

export type AiExercise = {
  uid: string;
  exercise_id: string;
  name: string;
  category: string | null;
  sets: number;
  reps: string;
  rest_seconds: number;
  notes: string;
  order: number;
  unit?: 'seg';
};
export type AiPlan = {
  title: string;
  summary: string;
  progression: string;
  days: { key: string; label: string; exercises: AiExercise[] }[];
};

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(n)));
const clean = (text: string, max: number) => {
  const t = text.replace(/\s+/g, ' ').trim();
  return t.length <= max ? t : `${t.slice(0, max - 1).trimEnd()}…`;
};

/** "8-12" dentro do que é razoável; o que não der para ler vira o padrão. */
export function safeReps(reps: string, min: number, max: number, fallback: string): string {
  const m = /^\s*(\d{1,3})(?:\s*(?:-|–|a)\s*(\d{1,3}))?\s*(?:s|seg)?\s*$/i.exec(reps);
  if (!m) return fallback;
  const low = clamp(Number(m[1]), min, max);
  const high = clamp(Number(m[2] ?? m[1]), min, max);
  return low >= high ? String(low) : `${low}-${high}`;
}

/** Duração aproximada: 40 s por série, a pausa e 1 min para trocar de aparelho. */
export const estimateMinutes = (exercises: { sets: number; rest_seconds: number }[]) =>
  Math.round(exercises.reduce((sum, e) => sum + e.sets * (40 + e.rest_seconds) + 60, 0) / 60);

const MIN_EXERCISES = 3;

/** Confere a resposta da IA e devolve o treino no formato de workouts.days, ou null se não der para usar. */
export function buildPlan(raw: RawPlan, answers: Answers, catalog: CatalogItem[], uid: () => string): AiPlan | null {
  if (raw.days.length !== answers.days) return null;
  const beginner = answers.level === 'iniciante';
  const minReps = beginner ? 8 : answers.goal === 'forca' ? 4 : 6;

  const days: AiPlan['days'] = [];
  for (const [i, day] of raw.days.entries()) {
    const seen = new Set<string>();
    const exercises: AiExercise[] = [];
    for (const e of day.exercises) {
      const item = catalog[e.n - 1];
      if (!item || seen.has(item.id)) continue;
      seen.add(item.id);
      const hold = HOLDS.includes(item.name);
      exercises.push({
        uid: uid(),
        exercise_id: item.id,
        name: item.name,
        category: item.category,
        sets: clamp(e.sets, 1, beginner ? 3 : 5),
        reps: hold ? safeReps(e.reps, 10, beginner ? 40 : 90, '20') : safeReps(e.reps, minReps, 20, '10-12'),
        rest_seconds: clamp(e.rest_seconds / 15, 2, 12) * 15,
        notes: clean(e.tip, 120),
        order: exercises.length,
        ...(hold ? { unit: 'seg' as const } : {}),
      });
    }
    // Passou do tempo pedido: saem os últimos, que são os menos importantes.
    while (exercises.length > MIN_EXERCISES && estimateMinutes(exercises) > answers.minutes * 1.15) exercises.pop();
    if (exercises.length < MIN_EXERCISES) return null;
    days.push({ key: String.fromCharCode(65 + i), label: clean(day.label, 50) || `Treino ${i + 1}`, exercises });
  }
  return { title: clean(raw.title, 50) || 'Treino com IA', summary: clean(raw.summary, 500), progression: clean(raw.progression, 400), days };
}

// ---------- Revisão da semana ----------

export const REVIEW_WINDOW_DAYS = 28;
export const REVIEW_MIN_LOGS = 3;

type Loads = Record<string, { weight?: string; reps?: string } | null> | null;
export type ReviewLog = { day_key: string | null; completed_at: string; pse: number | null; loads: unknown };
export type StoredExercise = { exercise_id: string; name?: string; sets: number; reps: string; rest_seconds: number; notes?: string; unit?: string | null };
export type StoredDay = { key: string; label: string; exercises?: StoredExercise[] };

export type ReviewItem = { dayKey: string; exercise: StoredExercise; weights: number[]; history: string[] };

const weightOf = (value?: string) => {
  const w = parseFloat(String(value ?? '').replace(',', '.'));
  return w > 0 ? w : null;
};

/** Cada exercício do treino com o que a pessoa anotou, do treino mais antigo ao mais novo. */
export function reviewItems(days: StoredDay[], logs: ReviewLog[]): ReviewItem[] {
  const ordered = [...logs].sort((a, b) => a.completed_at.localeCompare(b.completed_at));
  return days.flatMap((day) =>
    (day.exercises ?? []).map((exercise) => {
      const entries = ordered
        .filter((l) => l.day_key === day.key)
        .map((l) => (l.loads as Loads)?.[exercise.exercise_id])
        .filter((e) => !!e);
      return {
        dayKey: day.key,
        exercise,
        weights: entries.flatMap((e) => weightOf(e!.weight) ?? []),
        history: entries.slice(-6).map((e) => {
          const reps = parseInt(String(e!.reps ?? ''), 10);
          return `${weightOf(e!.weight) ?? '?'} kg${reps > 0 ? ` x ${reps}` : ''}`;
        }),
      };
    }),
  );
}

export const reviewSchema = z.object({
  summary: z.string().describe('Duas ou três frases sobre o que a pessoa fez no período'),
  changes: z.array(
    z.object({
      n: z.number().int().describe('Número do exercício na lista'),
      sets: z.number().int(),
      reps: z.string(),
      rest_seconds: z.number().int(),
      load_kg: z.number().nullable().describe('Carga para tentar, ou null sem histórico de carga'),
      reason: z.string().describe('O motivo em uma frase curta, até 90 letras'),
    }),
  ),
  next_step: z.string().describe('Uma frase com o foco da próxima semana'),
});
export type RawReview = z.infer<typeof reviewSchema>;

export const REVIEW_SYSTEM = `Você revisa o treino de musculação de um adulto saudável que treina sem personal, em português do Brasil. Recebe o treino atual e o que a pessoa anotou.

Como revisar:
- Mude só o que os registros justificam. Se está tudo bem, devolva a lista de mudanças vazia.
- Quem completou o topo das repetições com a mesma carga em dois treinos pode subir um pouco. Quem ficou abaixo do mínimo deve manter ou baixar.
- Esforço de 0 a 10: média acima de 8 pede menos séries ou mais pausa; abaixo de 5 permite avançar.
- Quem treinou menos dias que o planejado precisa de um treino mais fácil de cumprir, não de bronca.
- No máximo seis mudanças, as mais importantes. Não troque exercícios.

Como escrever: frases simples, sem termo técnico, sem emoji, tratando a pessoa por "você". Use só os números recebidos. Não prometa resultado, não fale de doença, dor, dieta ou remédio, e não se apresente como profissional.`;

export function reviewPrompt(days: StoredDay[], items: ReviewItem[], logs: ReviewLog[]): string {
  const efforts = [...logs].sort((a, b) => a.completed_at.localeCompare(b.completed_at)).flatMap((l) => l.pse ?? []);
  return [
    `Período: últimos ${REVIEW_WINDOW_DAYS} dias`,
    `Treinos feitos: ${logs.length}. O plano tem ${plural(days.length, 'treino')} por semana.`,
    `Esforço de cada treino, do mais antigo ao mais novo: ${efforts.join(', ') || 'não anotado'}`,
    '',
    'Exercícios (número; treino; nome; séries x repetições; pausa; anotações do mais antigo ao mais novo):',
    ...items.map(({ dayKey, exercise: e, history }, i) =>
      [i + 1, dayKey, clean(e.name ?? 'Exercício', 60), `${e.sets}x${e.reps}${e.unit === 'seg' ? ' segundos' : ''}`, `${e.rest_seconds}s`, history.join(', ') || 'sem anotação'].join('; '),
    ),
  ].join('\n');
}

export type ReviewChange = {
  dayKey: string;
  exercise_id: string;
  name: string;
  before: { sets: number; reps: string; rest_seconds: number };
  after: { sets: number; reps: string; rest_seconds: number };
  unit?: 'seg';
  load_kg: number | null;
  reason: string;
};
export type AiReview = { summary: string; next_step: string; changes: ReviewChange[] };

/** Carga dentro do seguro: no máximo 10% (ou 2,5 kg) acima da maior já anotada, em passos de 0,5 kg. */
export function safeLoad(suggested: number | null, weights: number[]): number | null {
  if (suggested === null || !weights.length || !(suggested > 0)) return null;
  const best = Math.max(...weights);
  const top = Math.max(best * 1.1, best + 2.5);
  return Math.floor(Math.min(top, Math.max(best * 0.5, suggested)) * 2) / 2;
}

export function buildReview(raw: RawReview, items: ReviewItem[]): AiReview {
  const seen = new Set<number>();
  const changes = raw.changes.flatMap((c): ReviewChange[] => {
    const item = items[c.n - 1];
    if (!item || seen.has(c.n)) return [];
    seen.add(c.n);
    const { exercise: e, dayKey, weights } = item;
    const seconds = e.unit === 'seg';
    const before = { sets: e.sets, reps: e.reps, rest_seconds: e.rest_seconds };
    const after = {
      // Uma série a mais ou a menos por semana, nunca um salto.
      sets: clamp(clamp(c.sets, 1, 6), Math.max(1, e.sets - 1), e.sets + 1),
      reps: safeReps(c.reps, seconds ? 10 : 4, seconds ? 120 : 25, e.reps),
      rest_seconds: c.rest_seconds === e.rest_seconds ? e.rest_seconds : clamp(c.rest_seconds / 15, 2, 12) * 15,
    };
    const load_kg = safeLoad(c.load_kg, weights);
    const same = after.sets === before.sets && after.reps === before.reps && after.rest_seconds === before.rest_seconds;
    if (same && (load_kg === null || load_kg === weights.at(-1))) return [];
    return [{ dayKey, exercise_id: e.exercise_id, name: e.name ?? 'Exercício', before, after, load_kg, reason: clean(c.reason, 140), ...(seconds ? { unit: 'seg' as const } : {}) }];
  });
  return { summary: clean(raw.summary, 500), next_step: clean(raw.next_step, 250), changes: changes.slice(0, 6) };
}

export const formatKg = (kg: number) => `${kg.toLocaleString('pt-BR')} kg`;
const LOAD_TIP = /^Tente [\d.,]+ kg\.\s*/;

/** Aplica as mudanças aceitas no treino. O que não casa mais (a pessoa editou o treino) fica como está. */
export function applyReview(days: StoredDay[], changes: ReviewChange[]): StoredDay[] {
  return days.map((day) => ({
    ...day,
    exercises: (day.exercises ?? []).map((e) => {
      const c = changes.find((x) => x.dayKey === day.key && x.exercise_id === e.exercise_id);
      if (!c || c.before.sets !== e.sets || c.before.reps !== e.reps || c.before.rest_seconds !== e.rest_seconds) return e;
      const notes = (e.notes ?? '').replace(LOAD_TIP, '');
      return { ...e, ...c.after, notes: c.load_kg === null ? notes : `Tente ${formatKg(c.load_kg)}. ${notes}`.trim() };
    }),
  }));
}
