// Importar treino de outro app: entende o texto de um PDF (ou colado) e procura cada
// exercício na biblioteca. Não inventa: o que não reconhece vira exercício novo com o
// nome do arquivo, ou volta em `ignored` para a pessoa ver.

import { normalizeText } from '@/lib/utils';

export type TextLine = {
  text: string;
  /** Tamanho da letra. Texto colado não tem: tudo fica igual. */
  size: number;
  /** Distância até a linha de cima, em alturas de letra. */
  gap: number;
};

export type ImportedExercise = {
  name: string;
  sets: number;
  reps: string;
  unit?: 'seg';
  /** null = o arquivo não informa. */
  rest_seconds: number | null;
  notes: string;
};
export type ImportedDay = { label: string; exercises: ImportedExercise[] };
export type ImportedWorkout = { name: string; days: ImportedDay[]; ignored: string[] };

const MAX_SETS = 20;
const MAX_LABEL = 60;
const MAX_NAME = 120;
// Nome quebrado em duas linhas fica junto; linha de outro assunto vem mais afastada.
const SAME_PARAGRAPH = 1.7;

/** Texto colado: linha em branco separa os assuntos. */
export function textToLines(text: string): TextLine[] {
  const lines: TextLine[] = [];
  let blank = true;
  for (const raw of text.split(/\r?\n/)) {
    const clean = raw.replace(/[^\S\t]+/g, ' ').trim();
    if (!clean) {
      blank = true;
      continue;
    }
    lines.push({ text: clean, size: 1, gap: blank ? 3 : 1 });
    blank = false;
  }
  return lines;
}

const FIELDS: [RegExp, 'sets' | 'reps' | 'load' | 'rest' | 'notes' | 'time'][] = [
  [/^s[ée]ries$/i, 'sets'],
  [/^(repeti[çc][õo]es|reps?)$/i, 'reps'],
  [/^(carga|peso)$/i, 'load'],
  [/^(intervalo|descanso|pausa)$/i, 'rest'],
  [/^(tempo|dura[çc][ãa]o)$/i, 'time'],
  [/^(obs|observa[çc][ãa]o|observa[çc][õo]es|m[ée]todo|t[ée]cnica|cad[êe]ncia|velocidade)$/i, 'notes'],
];
const LABEL =
  /(s[ée]ries|repeti[çc][õo]es|reps?|carga|peso|intervalo|descanso|pausa|tempo|dura[çc][ãa]o|obs|observa[çc][ãa]o|observa[çc][õo]es|m[ée]todo|t[ée]cnica|cad[êe]ncia|velocidade)\.?\s*:\s*/gi;

const ROUTINE = /^(rotina|programa|ficha|plano)\s*:\s*(.+)$/i;
const NOISE = /^(p[áa]gina\b.*|\d+\s*(\/|de)\s*\d+|(https?:\/\/|www\.)\S+)$/i;
const DAY_START =
  /^((treino|dia|ficha)\s+([a-g]|\d{1,2})(?![\p{L}\d])|(segunda|ter[çc]a|quarta|quinta|sexta)(-feira)?(?!\p{L})|(s[áa]bado|domingo)(?!\p{L})|[A-G]\s*[-–:]\s*\p{L})/iu;
const HEADING_WORDS = new Set(
  (
    'treino dia membro membros superior superiores inferior inferiores peito peitoral costas dorsal ombro ombros deltoide trapezio ' +
    'biceps triceps braco bracos antebraco antebracos perna pernas quadriceps posterior posteriores coxa coxas gluteo gluteos ' +
    'panturrilha panturrilhas abdomen abdominal abdominais core cardio aerobico full body push pull legs completo'
  ).split(' '),
);
const CONNECTORS = new Set(['e', 'de', 'do', 'da', 'com', 'and']);

/** "Peito / Costas", "Membros inferiores": só palavras de grupo muscular. */
function isMuscleHeading(text: string) {
  const words = normalizeText(text).split(/[^a-z0-9]+/).filter(Boolean);
  const meaningful = words.filter((w) => !CONNECTORS.has(w));
  return meaningful.length > 0 && meaningful.every((w) => HEADING_WORDS.has(w));
}

const isHeading = (text: string) => DAY_START.test(text) || isMuscleHeading(text) || (text.endsWith(':') && text.length <= MAX_LABEL);

/** Segundos de "60s", "1 min", "1'30", "1:30" ou "90". Em faixas ("30-60s") vale o maior. */
export function parseRest(value: string): number | null {
  const v = value.toLowerCase().replace(',', '.');
  const clock = v.match(/(\d+)\s*(?:'|:|min(?:uto)?s?\s*e?)\s*(\d{1,2})(?!\d)/);
  if (clock) return Number(clock[1]) * 60 + Number(clock[2]);
  const found = v.match(/(?:\d+(?:\.\d+)?\s*(?:-|–|a|\/)\s*)?(\d+(?:\.\d+)?)\s*(m|')?/);
  if (!found) return null;
  return Math.round(Number(found[1]) * (found[2] ? 60 : 1));
}

const clampSets = (n: number) => Math.min(MAX_SETS, Math.max(1, n || 1));

/** "10 - 12" → "10-12"; "30 seg" vira isometria de 30 segundos. */
function parseReps(value: string): { reps: string; unit?: 'seg' } {
  const reps = value
    .replace(/\s*(repeti[çc][õo]es|reps?)\.?$/i, '')
    .replace(/(\d)\s*[-–/]\s*(?=\d)/g, (m, d) => d + (m.includes('/') ? '/' : '-'))
    .trim();
  const seconds = reps.match(/^(\d+(?:-\d+)?)\s*(s|seg|segs|segundos?|")$/i);
  return seconds ? { reps: seconds[1], unit: 'seg' } : { reps };
}

function parseSets(value: string): { sets: number; reps?: string; unit?: 'seg' } | null {
  const both = value.match(/^(\d{1,2})\s*(?:[x×*]|s[ée]ries?\s*(?:de|x))\s*(.+)$/i);
  if (both) return { sets: clampSets(Number(both[1])), ...parseReps(both[2]) };
  const only = value.match(/^(?:\d{1,2}\s*(?:-|–|a)\s*)?(\d{1,2})\b/);
  return only ? { sets: clampSets(Number(only[1])) } : null;
}

// Séries e repetições no meio da linha: "4x10", "3 séries de 12".
const NUMBER = String.raw`\d+(?:\s*(?:[-–/+]|a)\s*\d+)*`;
const INLINE = new RegExp(
  String.raw`(?:^|[^\d])(\d{1,2})\s*(?:[x×*]|s[ée]ries?\s*(?:de|x))\s*(${NUMBER}|(?:at[ée]\s+(?:a\s+)?)?falha|m[áa]x(?:imo)?\.?)\s*(segundos?|segs?|s|"|min(?:utos?)?)?(?![\p{L}\d])\s*(?:repeti[çc][õo]es|reps?)?(?!\p{L})`,
  'iu',
);
const PER_SET = /^(?:s[ée]rie|set)\s*\d+\s*[:\-–.]?\s*(.+)$/i;
const trimSeparators = (text: string) => text.replace(/^[\s\-–—:;,.|•]+|[\s\-–—:;,|•(]+$/g, '').trim();
const cleanName = (text: string) =>
  trimSeparators(text.replace(/^\s*(?:[•*▪●◦✓-]\s*|\d{1,2}\s*[.)ºª°]\s*(?=\p{L})|\d{1,2}\s*[-–]\s*(?=\p{L}))+/u, '')).slice(0, MAX_NAME);
const hasLetters = (text: string) => /\p{L}{2}/u.test(text);

/** Sobra da linha "Supino 4x10 60s 20kg": separa pausa e carga do resto. */
function parseTail(tail: string): { rest: number | null; notes: string } {
  let left = tail;
  let rest: number | null = null;
  const notes: string[] = [];
  const load = left.match(/\d+(?:[.,]\d+)?\s*kg\b/i);
  if (load) {
    left = left.replace(load[0], ' ');
    if (parseFloat(load[0].replace(',', '.')) > 0) notes.push(`Carga: ${load[0]}`);
  }
  const pause = left.match(
    /(?:(?:descanso|intervalo|pausa|desc\.?|int\.?)\s*(?:de\s*)?)?\d+(?:\s*(?:'|:)\s*\d{2}|(?:\s*[-–a]\s*\d+)?\s*(?:segundos?|segs?|s|min(?:utos?)?|['"]))(?!\p{L})"?(?:\s*(?:de\s+)?(?:descanso|intervalo|pausa))?/iu,
  );
  if (pause) {
    rest = parseRest(pause[0].replace(/^\D+/, ''));
    left = left.replace(pause[0], ' ');
  }
  const extra = trimSeparators(left.replace(/[()]/g, ' ').replace(/\s+/g, ' '));
  if (hasLetters(extra)) notes.unshift(extra);
  return { rest, notes: notes.join('. ') };
}

export function parseWorkout(lines: TextLine[]): ImportedWorkout {
  const result: ImportedWorkout = { name: '', days: [], ignored: [] };
  let pending: TextLine[] = [];
  let current: ImportedExercise | null = null;
  let columns: ('sets' | 'reps' | 'rest' | 'load')[] = []; // colunas da tabela, na ordem do título

  const lastDay = () => result.days[result.days.length - 1] as ImportedDay | undefined;
  const drop = (rows: TextLine[]) => {
    // Antes do primeiro treino vem o cabeçalho do outro app: nome, objetivo, nível.
    if (lastDay()) result.ignored.push(...rows.map((r) => r.text));
  };
  const startDay = (label: string) => {
    const clean = trimSeparators(label).slice(0, MAX_LABEL);
    if (lastDay() && !lastDay()!.exercises.length) lastDay()!.label = clean;
    else result.days.push({ label: clean, exercises: [] });
    current = null;
  };

  /** O que veio antes do exercício: título do treino ou texto solto. */
  function closePending(nameSize: number) {
    const title = pending[pending.length - 1];
    const bigger = title && title.size > nameSize * 1.1;
    if (title && title.text.length <= MAX_LABEL && (!lastDay() || bigger || isHeading(title.text))) {
      drop(pending.slice(0, -1));
      startDay(title.text);
    } else drop(pending);
    pending = [];
  }

  function addExercise(name: string, size: number) {
    closePending(size);
    if (!lastDay()) startDay('Treino A');
    current = { name, sets: 3, reps: '10-12', rest_seconds: null, notes: '' };
    lastDay()!.exercises.push(current);
    return current;
  }

  /** O nome é o último parágrafo antes das séries, mesmo quebrado em mais de uma linha. */
  function nameFromPending(): ImportedExercise | null {
    let from = pending.length - 1;
    if (from < 0) return null;
    while (
      from > 0 &&
      pending[from].gap < SAME_PARAGRAPH &&
      Math.abs(pending[from].size - pending[from - 1].size) < 0.1 &&
      !isHeading(pending[from - 1].text)
    )
      from--;
    const rows = pending.slice(from);
    const name = cleanName(rows.map((r) => r.text).join(' '));
    if (!hasLetters(name)) return null;
    pending = pending.slice(0, from);
    return addExercise(name, rows[0].size);
  }

  const addNote = (ex: ImportedExercise, note: string) => {
    if (note) ex.notes = ex.notes ? `${ex.notes}. ${note}` : note;
  };

  function readFields(line: string, labels: RegExpMatchArray[]) {
    const before = cleanName(line.slice(0, labels[0].index));
    if (hasLetters(before)) {
      pending.push({ text: before, size: pending[pending.length - 1]?.size ?? 1, gap: 3 });
    }
    labels.forEach((label, i) => {
      const value = trimSeparators(line.slice(label.index! + label[0].length, labels[i + 1]?.index));
      const kind = FIELDS.find(([re]) => re.test(label[1]))![1];
      if (pending.length && (kind === 'sets' || kind === 'reps' || kind === 'time')) {
        nameFromPending();
      }
      const ex = current;
      if (!ex || !value) return;
      if (kind === 'sets') Object.assign(ex, parseSets(value));
      else if (kind === 'reps') Object.assign(ex, parseReps(value));
      else if (kind === 'time') Object.assign(ex, /min|:/.test(value) ? { sets: 1, reps: value } : parseReps(`${value.replace(/\D+$/, '')}s`));
      else if (kind === 'rest') ex.rest_seconds = parseRest(value);
      else if (kind === 'load') {
        if (/[1-9]/.test(value)) addNote(ex, `Carga: ${value}`);
      } else addNote(ex, /^obs/i.test(label[1]) ? value : `${label[1]}: ${value}`);
    });
  }

  for (const line of lines) {
    const text = line.text.trim();
    if (!text || NOISE.test(text)) continue;

    const routine = text.match(ROUTINE);
    if (routine && !lastDay()) {
      result.name = routine[2].slice(0, 80);
      pending = [];
      continue;
    }

    const labels = [...text.matchAll(LABEL)].filter((m) => m.index === 0 || /[^\p{L}]/u.test(text[m.index! - 1]));
    if (labels.length) {
      readFields(text, labels);
      continue;
    }

    // "Série 1: 60 kg x 10", uma linha por série (Hevy, Strong).
    const perSet = text.match(PER_SET);
    if (perSet && !/^\d+$/.test(perSet[1])) {
      const fresh = pending.length ? nameFromPending() : null;
      const reps = perSet[1].match(/[x×]\s*(\d+)/i)?.[1] ?? perSet[1].match(/(\d+)\s*reps?/i)?.[1];
      const ex = fresh ?? (current as ImportedExercise | null);
      if (ex) {
        if (fresh) Object.assign(ex, { sets: 1, reps: reps ?? ex.reps });
        else {
          ex.sets = clampSets(ex.sets + 1);
          if (reps && !ex.reps.split('/').every((r) => r === reps)) {
            const all = ex.reps.split('/');
            ex.reps = [...(all.length === 1 ? Array(ex.sets - 1).fill(all[0]) : all), reps].join('/');
          } else if (reps && ex.reps.includes('/')) ex.reps += `/${reps}`;
        }
      }
      continue;
    }

    const inline = text.match(INLINE);
    if (inline) {
      const start = inline.index! + inline[0].search(/\d/);
      const before = cleanName(text.slice(0, start).replace(/\d+\s*(?:-|–|a)\s*$/, ''));
      const after = text.slice(inline.index! + inline[0].length);
      const tail = parseTail(after);
      let ex: ImportedExercise | null;
      if (hasLetters(before)) ex = addExercise(before, line.size);
      else if (pending.length) ex = nameFromPending();
      else if (hasLetters(trimSeparators(after)) && tail.notes) {
        // "4x10 Supino reto"
        ex = addExercise(cleanName(tail.notes.replace(/\.? ?Carga: .*$/, '')), line.size);
        tail.notes = tail.notes.match(/Carga: .*$/)?.[0] ?? '';
      } else ex = null;
      if (!ex) {
        drop([line]);
        continue;
      }
      const seconds = /^(s|"|seg)/i.test(inline[3] ?? '');
      const minutes = /^min/i.test(inline[3] ?? '');
      Object.assign(ex, { sets: clampSets(Number(inline[1])) }, parseReps(inline[2] + (seconds ? 's' : '')));
      if (minutes) ex.reps += ' min';
      ex.rest_seconds = tail.rest;
      addNote(ex, tail.notes);
      continue;
    }

    // Tabela "Exercício | Séries | Repetições | Descanso".
    const flat = normalizeText(text);
    if (/\bseries\b/.test(flat) && /\brep/.test(flat)) {
      columns = flat.split(/[^a-z]+/).flatMap((w) => (w === 'series' ? 'sets' : /^rep/.test(w) ? 'reps' : /^(descanso|intervalo|pausa)$/.test(w) ? 'rest' : /^(carga|peso)$/.test(w) ? 'load' : []));
      continue;
    }
    const words = text.split(/\s+/);
    const cells = words.slice(-columns.length);
    const rowName = cleanName(words.slice(0, -columns.length).join(' '));
    if (columns.length && hasLetters(rowName) && cells.every((c) => /^\d/.test(c))) {
      const ex = addExercise(rowName, line.size);
      columns.forEach((column, i) => {
        if (column === 'sets') Object.assign(ex, parseSets(cells[i]));
        else if (column === 'reps') Object.assign(ex, parseReps(cells[i]));
        else if (column === 'rest') ex.rest_seconds = parseRest(cells[i]);
        else if (/[1-9]/.test(cells[i])) addNote(ex, `Carga: ${cells[i]}`);
      });
      continue;
    }

    if (DAY_START.test(text) && text.length <= MAX_LABEL) {
      drop(pending);
      pending = [];
      startDay(text);
      continue;
    }
    pending.push({ ...line, text });
  }

  drop(pending);
  result.days = result.days.filter((d) => d.exercises.length);
  return result;
}

// ---------- Ligação com a biblioteca ----------

type LibraryItem = { id: string; name: string; category: string | null; equipment: string | null; is_public?: boolean };

const STOPWORDS = new Set(['com', 'de', 'do', 'da', 'dos', 'das', 'no', 'na', 'nos', 'nas', 'em', 'o', 'a', 'e', 'para', 'the']);
// Detalhes que não mudam o exercício.
const HARMLESS = new Set(['pegada', 'pronada', 'tradicional', 'simultaneo', 'simultanea']);
const ALIASES: Record<string, string> = {
  voador: 'Peck deck (voador)',
  'peck deck': 'Peck deck (voador)',
  'pull up': 'Barra fixa (pull-up)',
  'levantamento romeno': 'Stiff (levantamento romeno)',
  'battle rope': 'Corda naval (battle rope)',
  'puxada frontal': 'Puxada frente',
  'pulley frente': 'Puxada frente',
  'triceps na corda': 'Tríceps corda',
  'triceps pulley corda': 'Tríceps corda',
  'elevacao de quadril': 'Elevação pélvica',
  'hip thrust': 'Elevação pélvica',
};

const plain = (text: string) =>
  normalizeText(text)
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
const tokens = (text: string) =>
  plain(text)
    .split(' ')
    .map((w) => w.replace(/^halteres$/, 'halter').replace(/(?<=[a-z]{3}[aeo])s$/, ''))
    .filter((w) => w && !STOPWORDS.has(w));

/**
 * O mesmo exercício na biblioteca, ou null. Só liga quando a diferença é de escrita ou
 * do aparelho já previsto: "banco inclinado" ou "na polia" é outro exercício.
 */
export function matchExercise<T extends LibraryItem>(name: string, library: T[]): T | null {
  const wanted = plain(name);
  // As públicas primeiro: são as que têm demonstração.
  const items = [...library].sort((a, b) => Number(b.is_public ?? true) - Number(a.is_public ?? true));
  const alias = ALIASES[wanted];
  const exact = items.find((i) => plain(i.name) === wanted) ?? (alias && items.find((i) => i.name === alias));
  if (exact) return exact;

  const mine = new Set(tokens(name));
  if (!mine.size) return null;
  let best: { item: T; extras: number } | null = null;
  for (const item of items) {
    const base = tokens(item.name.replace(/\(.*?\)/g, ' '));
    if (!base.length || !base.every((w) => mine.has(w))) continue;
    const gear = new Set(tokens(item.equipment ?? ''));
    const extras = [...mine].filter((w) => !base.includes(w));
    const bar = (gear.has('barra') || base.includes('barra')) && !gear.has('w');
    if (!extras.every((w) => gear.has(w) || HARMLESS.has(w) || (bar && (w === 'reta' || w === 'livre')))) continue;
    if (!best || extras.length < best.extras) best = { item, extras: extras.length };
  }
  return best?.item ?? null;
}

// A ordem importa: "tríceps testa" antes de "testa", "elevação pélvica" antes de "elevação".
const CATEGORY_WORDS: [RegExp, string][] = [
  [/triceps|frances|mergulho|supino fechado/, 'Tríceps'],
  [/esteira|bicicleta|bike|corrida|caminhada|eliptico|transport|escada|pular corda|hiit|ergometrico/, 'Cardio'],
  [/panturrilha|gemeos|perna|leg press|agachamento|extensora|flexora|afundo|passada|avanco|stiff|adutora|hack|bulgaro|step/, 'Perna'],
  [/glute|pelvica|abdu|abdutora|coice|hip thrust|quadril/, 'Glúteo'],
  [/abdom|prancha|infra|obliquo|elevacao de pernas/, 'Core'],
  [/rosca|biceps/, 'Bíceps'],
  [/crucifixo invert|desenvolvimento|elevacao (lateral|frontal)|remada alta|encolhimento|ombro|deltoide|face pull/, 'Ombro'],
  [/supino|crucifixo|crossover|cross over|peck|voador|flexao de braco|peito|pullover/, 'Peito'],
  [/remada|puxada|pulley|barra fixa|terra|lombar|serrote|costas|pulldown/, 'Costas'],
];

/** Grupo muscular pelo nome do exercício; na dúvida, pelo título quando ele cita um grupo só. */
export function guessCategory(name: string, dayLabel = ''): string | null {
  const n = normalizeText(name);
  if (/elevacao de perna/.test(n)) return 'Core';
  const byName = CATEGORY_WORDS.find(([re]) => re.test(n));
  if (byName) return byName[1];
  const groups = ['Peito', 'Costas', 'Ombro', 'Bíceps', 'Tríceps', 'Perna', 'Glúteo', 'Core', 'Cardio'].filter((g) =>
    normalizeText(dayLabel).includes(normalizeText(g)),
  );
  if (groups.length === 1) return groups[0];
  return !groups.length && /inferiores/i.test(dayLabel) ? 'Perna' : null;
}
