import { describe, expect, it } from 'vitest';
import { itemsToLines, type PdfItem } from '@/lib/read-pdf';
import { guessCategory, matchExercise, parseRest, parseWorkout, textToLines } from '@/lib/workout-import';

const parse = (text: string) => parseWorkout(textToLines(text));
const short = (text: string) =>
  parse(text).days.map((d) => [d.label, ...d.exercises.map((e) => `${e.name} | ${e.sets}x${e.reps}${e.unit ?? ''}`)]);

/** Mesma disposição do PDF do MFit, com nomes inventados. */
function mfitPage(): PdfItem[] {
  const items: PdfItem[] = [];
  const put = (str: string, x: number, y: number, size: number) =>
    items.push({ str, transform: [size, 0, 0, size, x, y], width: str.length * size * 0.5 });
  put('Fulano de Tal', 90, 983, 15);
  put('Rotina:', 90, 964, 12);
  put('Treino de Teste', 136, 964, 12);
  put('\uf46d', 90, 949, 9);
  put('Hipertrofia', 99, 949, 9);
  put('Avançado', 99, 935, 9);
  put('Membros inferiores', 24, 877, 15);
  put('Sti', 43, 842, 9);
  put('\u0000', 56.5, 842, 9);
  put('com Barra Reta no Banco', 64, 842, 9);
  put('Inclinado', 43, 829, 9);
  put('Séries', 43, 809, 9);
  put(':', 70, 809, 9);
  put('3 x 8 + 10', 78, 809, 9);
  put('Carga', 43, 795, 9);
  put(':', 66, 795, 9);
  put('0kg', 74, 795, 9);
  put('Leg Press 45', 43, 716, 9);
  put('Séries:', 43, 696, 9);
  put('4 x 30s', 78, 696, 9);
  put('Carga:', 43, 682, 9);
  put('80kg', 74, 682, 9);
  put('Peito', 24, 620, 15);
  put('Supino Reto', 43, 590, 9);
  put('Séries: 4 x 12', 43, 570, 9);
  return items;
}

describe('PDF do MFit', () => {
  const workout = parseWorkout(itemsToLines(mfitPage()));

  it('lê rotina, treinos e exercícios, sem o nome da pessoa', () => {
    expect(workout.name).toBe('Treino de Teste');
    expect(workout.days.map((d) => d.label)).toEqual(['Membros inferiores', 'Peito']);
    expect(JSON.stringify(workout)).not.toContain('Fulano');
    expect(workout.ignored).toEqual([]);
  });

  it('junta o nome quebrado em duas linhas e recupera as letras ligadas', () => {
    expect(workout.days[0].exercises[0]).toEqual({
      name: 'Stiff com Barra Reta no Banco Inclinado',
      sets: 3,
      reps: '8 + 10',
      rest_seconds: null,
      notes: '',
    });
  });

  it('guarda a carga nas observações e entende segundos', () => {
    expect(workout.days[0].exercises[1]).toMatchObject({ sets: 4, reps: '30', unit: 'seg', notes: 'Carga: 80kg' });
  });
});

describe('texto colado', () => {
  it('uma linha por exercício, com títulos', () => {
    expect(
      short('Treino A - Peito\n1. Supino reto 4x10-12 60s\n2) Crucifixo - 3 x 12\nTreino B - Costas\n- Remada curvada: 3 séries de 10 repetições'),
    ).toEqual([
      ['Treino A - Peito', 'Supino reto | 4x10-12', 'Crucifixo | 3x12'],
      ['Treino B - Costas', 'Remada curvada | 3x10'],
    ]);
  });

  it('pausa, carga e detalhe depois das séries', () => {
    const [day] = parse('Leg press 45 4x12 80kg descanso 90s (pés afastados)').days;
    expect(day.label).toBe('Treino A');
    expect(day.exercises[0]).toMatchObject({ name: 'Leg press 45', sets: 4, reps: '12', rest_seconds: 90 });
    expect(day.exercises[0].notes).toContain('pés afastados');
    expect(day.exercises[0].notes).toContain('80kg');
  });

  it('séries antes do nome, falha e isometria', () => {
    expect(short('4x10 Supino reto\nFlexão 3x falha\nPrancha 3x30s\nEsteira 1x20 min')).toEqual([
      ['Treino A', 'Supino reto | 4x10', 'Flexão | 3xfalha', 'Prancha | 3x30seg', 'Esteira | 1x20 min'],
    ]);
  });

  it('campos com rótulo, na mesma linha ou em linhas separadas', () => {
    const [day] = parse(
      'Pernas\n\nAgachamento livre\nSéries: 4 Repetições: 8 a 10 Descanso: 1:30\nObs: descer devagar\n\nCadeira extensora\nSéries: 3\nRepetições: 15',
    ).days;
    expect(day.label).toBe('Pernas');
    expect(day.exercises).toEqual([
      { name: 'Agachamento livre', sets: 4, reps: '8 a 10', rest_seconds: 90, notes: 'descer devagar' },
      { name: 'Cadeira extensora', sets: 3, reps: '15', rest_seconds: null, notes: '' },
    ]);
  });

  it('uma linha por série', () => {
    expect(short('Supino reto\nSérie 1: 60 kg x 10\nSérie 2: 60 kg x 10\n\nRemada baixa\nSérie 1: 40 kg x 12\nSérie 2: 45 kg x 10')).toEqual([
      ['Treino A', 'Supino reto | 2x10', 'Remada baixa | 2x12/10'],
    ]);
  });

  it('tabela com colunas', () => {
    expect(short('Exercício Séries Repetições Descanso\nSupino reto 4 10-12 60\nLeg press 45 3 15 90')).toEqual([
      ['Treino A', 'Supino reto | 4x10-12', 'Leg press 45 | 3x15'],
    ]);
  });

  it('avisa o que não entendeu e não inventa treino', () => {
    expect(parse('Treino A\nSupino reto 3x10\nbeber bastante água').ignored).toEqual(['beber bastante água']);
    expect(parse('lista de compras\narroz\nfeijão').days).toEqual([]);
    expect(parse('').days).toEqual([]);
  });
});

it('pausa em segundos', () => {
  expect(['60s', '1 min', '1:30', "1'30", '30-60s', '90', '2 minutos', 'livre'].map(parseRest)).toEqual([60, 60, 90, 90, 60, 90, 120, null]);
});

describe('biblioteca', () => {
  const library = [
    ['Supino reto com barra', 'Barra'],
    ['Flexão de braço', 'Peso do corpo'],
    ['Leg press 45°', 'Máquina'],
    ['Elevação lateral', 'Halteres'],
    ['Remada curvada com barra', 'Barra'],
    ['Tríceps testa', 'Barra W'],
    ['Rosca alternada com halteres', 'Halteres'],
    ['Mesa flexora', 'Máquina'],
    ['Peck deck (voador)', 'Máquina'],
    ['Stiff (levantamento romeno)', 'Barra'],
  ].map(([name, equipment]) => ({ id: name, name, equipment, category: null, is_public: true }));
  const match = (name: string) => matchExercise(name, library)?.name ?? null;

  it('liga quando só a escrita muda', () => {
    expect(match('FLEXAO DE BRAÇOS')).toBe('Flexão de braço');
    expect(match('Leg Press 45')).toBe('Leg press 45°');
    expect(match('Elevação Lateral com Halteres')).toBe('Elevação lateral');
    expect(match('Remada Curvada com Barra Reta (Pegada Pronada)')).toBe('Remada curvada com barra');
    expect(match('Voador')).toBe('Peck deck (voador)');
    expect(match('Stiff')).toBe('Stiff (levantamento romeno)');
  });

  it('não troca uma variação por outra', () => {
    for (const name of [
      'Supino Reto com Halteres',
      'Rosca Alternada Banco Inclinado',
      'Tríceps Testa Barra Reta',
      'Elevação lateral na polia',
      'Cadeira Flexora',
      'Stiff pés afastados com Barra Livre',
      'Flexão de Braços Declinada',
    ])
      expect(match(name), name).toBeNull();
  });

  it('grupo muscular pelo nome', () => {
    expect(guessCategory('Cadeira Flexora')).toBe('Perna');
    expect(guessCategory('Tríceps Testa Barra Reta')).toBe('Tríceps');
    expect(guessCategory('Rosca Alternada Banco Inclinado')).toBe('Bíceps');
    expect(guessCategory('Elevação Frontal com Anilha')).toBe('Ombro');
    expect(guessCategory('Movimento novo', 'Peito')).toBe('Peito');
    expect(guessCategory('Movimento novo', 'Peito / Costas')).toBeNull();
  });
});
