// Treinos prontos para quem começa sem personal. São sugestões gerais, de corpo
// inteiro ou por grupo muscular, com volume moderado. Os nomes seguem a biblioteca
// de exercícios (supabase/seed_exercises.sql) para herdar vídeo e histórico.

export type StarterExercise = {
  name: string;
  sets: number;
  reps: string;
  rest_seconds: number;
  notes?: string;
  unit?: 'seg';
};

export type StarterPlan = {
  id: string;
  name: string;
  place: 'casa' | 'academia';
  audience: string;
  rhythm: string;
  days: { key: string; label: string; exercises: StarterExercise[] }[];
};

const ex = (name: string, sets: number, reps: string, rest_seconds = 60, notes = ''): StarterExercise => ({
  name,
  sets,
  reps,
  rest_seconds,
  notes,
});
const hold = (name: string, sets: number, seconds: number, notes = ''): StarterExercise => ({
  ...ex(name, sets, String(seconds), 45, notes),
  unit: 'seg',
});

export const STARTER_PLANS: StarterPlan[] = [
  {
    id: 'casa',
    name: 'Em casa, sem equipamento',
    place: 'casa',
    audience: 'Para começar hoje, só com o peso do corpo',
    rhythm: '2 a 4 vezes por semana, alternando A e B',
    days: [
      {
        key: 'A',
        label: 'Pernas e abdômen',
        exercises: [
          ex('Agachamento sumô', 3, '10-12', 60, 'Sem peso. Desça até onde for confortável.'),
          ex('Elevação pélvica', 3, '12-15'),
          ex('Panturrilha em pé', 3, '15'),
          ex('Abdominal supra', 3, '10-12', 45),
          hold('Prancha abdominal', 3, 20, 'Apoie os joelhos se precisar.'),
        ],
      },
      {
        key: 'B',
        label: 'Braços, peito e abdômen',
        exercises: [
          ex('Flexão de braço', 3, '6-10', 75, 'Apoie os joelhos se precisar.'),
          ex('Mergulho no banco', 3, '8-10', 75, 'Use uma cadeira firme, encostada na parede.'),
          ex('Abdominal bicicleta', 3, '10-12', 45),
          hold('Prancha lateral', 2, 15, 'Faça os dois lados.'),
        ],
      },
    ],
  },
  {
    id: 'academia-inicio',
    name: 'Academia, começando do zero',
    place: 'academia',
    audience: 'Para quem nunca treinou ou está voltando',
    rhythm: '2 a 3 vezes por semana, com um dia de descanso entre eles',
    days: [
      {
        key: 'A',
        label: 'Corpo inteiro 1',
        exercises: [
          ex('Leg press 45°', 3, '12', 75, 'Comece leve e ajuste a carga aos poucos.'),
          ex('Peck deck (voador)', 3, '12'),
          ex('Puxada frente', 3, '12'),
          ex('Elevação lateral', 2, '12'),
          hold('Prancha abdominal', 3, 20),
        ],
      },
      {
        key: 'B',
        label: 'Corpo inteiro 2',
        exercises: [
          ex('Cadeira extensora', 3, '12'),
          ex('Mesa flexora', 3, '12'),
          ex('Remada baixa (cabo)', 3, '12'),
          ex('Desenvolvimento com halteres', 3, '10-12', 75),
          ex('Abdominal supra', 3, '12', 45),
        ],
      },
    ],
  },
  {
    id: 'academia-abc',
    name: 'Academia, treino ABC',
    place: 'academia',
    audience: 'Para quem já treina e conhece os aparelhos',
    rhythm: '3 a 6 vezes por semana, seguindo A, B e C',
    days: [
      {
        key: 'A',
        label: 'Peito, ombro e tríceps',
        exercises: [
          ex('Supino reto com barra', 4, '8-10', 90),
          ex('Supino inclinado com halteres', 3, '10-12', 75),
          ex('Desenvolvimento com halteres', 3, '10-12', 75),
          ex('Elevação lateral', 3, '12-15'),
          ex('Tríceps corda', 3, '10-12'),
        ],
      },
      {
        key: 'B',
        label: 'Costas e bíceps',
        exercises: [
          ex('Puxada frente', 4, '8-10', 90),
          ex('Remada baixa (cabo)', 3, '10-12', 75),
          ex('Remada unilateral com halter', 3, '10-12', 75),
          ex('Rosca direta com barra', 3, '10-12'),
          ex('Rosca martelo', 3, '10-12'),
        ],
      },
      {
        key: 'C',
        label: 'Pernas e abdômen',
        exercises: [
          ex('Agachamento livre', 4, '8-10', 120),
          ex('Leg press 45°', 3, '10-12', 90),
          ex('Mesa flexora', 3, '10-12'),
          ex('Panturrilha em pé', 4, '12-15'),
          hold('Prancha abdominal', 3, 30),
        ],
      },
    ],
  },
];

export const STARTER_EXERCISE_NAMES = Array.from(
  new Set(STARTER_PLANS.flatMap((p) => p.days.flatMap((d) => d.exercises.map((e) => e.name)))),
);

/**
 * Converte o plano para o formato de `workouts.days`. Se a biblioteca não tiver um
 * exercício, ele entra com um id próprio, o mesmo em todos os dias do treino.
 */
export function buildStarterDays(plan: StarterPlan, idByName: Record<string, string>, newId: () => string) {
  const ids = { ...idByName };
  return plan.days.map((day) => ({
    key: day.key,
    label: day.label,
    exercises: day.exercises.map((e, order) => ({
      ...e,
      uid: newId(),
      exercise_id: (ids[e.name] ??= newId()),
      notes: e.notes ?? '',
      order,
    })),
  }));
}
