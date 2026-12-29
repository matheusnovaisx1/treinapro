// Demonstrações dos exercícios feitas com o mascote. Cada exercício é uma lista de
// poses; o desenho calcula joelhos e cotovelos entre uma e outra, para o pé não sair
// do chão e a mão não soltar a barra. Medidas em um quadro de 200 x 160, chão em y=150.

export type Point = readonly [number, number];

export type SidePose = {
  hip: Point;
  /** Inclinação do tronco: 0 = em pé, 90 = deitado para a frente, -90 = deitado de costas. */
  lean: number;
  /** Mão. Sem o y, o braço fica esticado para baixo. */
  hand: readonly [number, number | null];
  foot: Point;
  /** Cotovelo ou joelho fixos, quando a perspectiva encurta o membro. */
  elbow?: Point;
  /** Giro do pé: 0 = apoiado no chão, -90 = ponta para cima. */
  toe?: number;
};

export type FrontPose = {
  /** Abertura do braço: 0 = ao lado do corpo, 90 = na altura do ombro. */
  arm: number;
  /** Quanto o antebraço dobra além do braço. */
  forearm: number;
};

export type Gear = 'barra-costas' | 'barra' | 'halteres' | 'cabo-baixo' | 'banco' | 'banco-remada';

type Common = { gear: Gear[]; seconds: number; cues: string[]; avoid: string };
export type ExerciseDemo = Common &
  ({ view: 'side'; poses: SidePose[]; elbowSide?: 1 | -1 } | { view: 'front'; poses: FrontPose[] });

export const EXERCISE_DEMOS: Record<string, ExerciseDemo> = {
  'Agachamento livre': {
    view: 'side',
    gear: ['barra-costas'],
    seconds: 3.6,
    poses: [
      { hip: [102, 78.1], lean: 8, hand: [106, 45], foot: [100, 146] },
      { hip: [80, 115], lean: 44, hand: [106, 88], foot: [100, 146] },
    ],
    cues: ['Pés na largura dos ombros, calcanhar sempre no chão.', 'Desça levando o quadril para trás, com as costas firmes.', 'Suba empurrando o chão, com a barra sobre o meio do pé.'],
    avoid: 'Não deixe os joelhos caírem para dentro nem arredonde as costas.',
  },
  'Levantamento terra': {
    view: 'side',
    gear: ['barra'],
    seconds: 3.8,
    poses: [
      { hip: [75, 106], lean: 63, hand: [111, null], foot: [100, 146] },
      { hip: [82, 88], lean: 52, hand: [111, null], foot: [100, 146] },
      { hip: [100, 78.1], lean: 3, hand: [108, null], foot: [100, 146] },
    ],
    cues: ['Barra encostada na canela e braços esticados.', 'Costas retas do começo ao fim.', 'Suba com a barra rente às pernas até ficar em pé.'],
    avoid: 'Não puxe com as costas curvadas nem jogue o tronco para trás no final.',
  },
  'Supino reto com barra': {
    view: 'side',
    gear: ['banco', 'barra'],
    seconds: 3.4,
    poses: [
      { hip: [112, 106], lean: -90, hand: [73, 62], foot: [142, 146] },
      { hip: [112, 106], lean: -90, hand: [83, 95], foot: [142, 146], elbow: [82, 117] },
    ],
    cues: ['Pés firmes no chão e costas apoiadas no banco.', 'Desça a barra devagar até o meio do peito.', 'Suba até esticar os braços, acima dos ombros.'],
    avoid: 'Não quique a barra no peito nem abra os cotovelos em linha com os ombros.',
  },
  'Remada baixa (cabo)': {
    view: 'side',
    gear: ['banco-remada', 'cabo-baixo'],
    seconds: 3.2,
    poses: [
      { hip: [56, 114], lean: 8, hand: [104, 86], foot: [116, 122], toe: -75 },
      { hip: [56, 114], lean: 0, hand: [70, 100], foot: [116, 122], toe: -75 },
    ],
    cues: ['Sente com o tronco reto e os joelhos um pouco dobrados.', 'Puxe até o abdômen, com os cotovelos perto do corpo.', 'Volte devagar até esticar os braços.'],
    avoid: 'Não balance o tronco para puxar o peso.',
  },
  'Elevação lateral': {
    view: 'front',
    gear: ['halteres'],
    seconds: 3,
    poses: [{ arm: 7, forearm: 6 }, { arm: 84, forearm: 5 }],
    cues: ['Em pé, halteres ao lado do corpo.', 'Suba os braços até a altura dos ombros, com o cotovelo levemente dobrado.', 'Desça devagar, sem soltar o peso.'],
    avoid: 'Não passe da altura dos ombros nem use o balanço do corpo.',
  },
  'Prancha abdominal': {
    view: 'side',
    gear: [],
    seconds: 4,
    poses: [
      { hip: [97, 132], lean: 80, hand: [158, 147], foot: [30, 143], elbow: [136, 147], toe: 75 },
      { hip: [97, 131.4], lean: 80.4, hand: [158, 147], foot: [30, 143], elbow: [136, 147], toe: 75 },
    ],
    cues: ['Antebraços no chão, com os cotovelos embaixo dos ombros.', 'Corpo em linha reta, da cabeça ao calcanhar.', 'Contraia o abdômen e continue respirando.'],
    avoid: 'Não deixe o quadril cair nem levantar demais.',
  },
};
