// Demonstrações dos exercícios feitas com o mascote. Cada exercício é uma lista de
// poses; o desenho calcula joelhos e cotovelos entre uma e outra, para o pé não sair
// do chão e a mão não soltar a barra. Medidas em um quadro de 200 x 160, chão em y=150.
//
// Ângulos de braço e perna: 0 = para baixo, 90 = para a frente (direita), 180 = para cima.
// São do quadro, não do corpo: não mudam quando o tronco inclina.

import { normalizeText } from '@/lib/utils';

export type Point = readonly [number, number];
export type Limb =
  /** Ponta do membro; a articulação do meio é calculada (ou fixada por `mid`). */
  | { to: readonly [number, number | null]; mid?: Point }
  /** Ângulos da parte de cima e da de baixo. */
  | { turn: readonly [number, number] };

export type SidePose = {
  /** O corpo é preso pelo quadril ou pelo ombro. */
  hip?: Point;
  shoulder?: Point;
  /** Inclinação do tronco: 0 = em pé, 90 = de bruços, -90 = deitado de costas. */
  lean: number;
  arm: Limb;
  leg: Limb;
  /** Braço e perna do outro lado do corpo, mais apagados. */
  arm2?: Limb;
  leg2?: Limb;
  /** Giro do pé: 0 = apoiado no chão, -90 = ponta para cima. */
  toe?: number;
  toe2?: number;
};

/** Metade direita do corpo; a esquerda é espelhada. O x é a distância até o centro. */
export type FrontPose = {
  hip: number;
  arm: Limb;
  leg: Limb;
  /** Ombros subindo em direção às orelhas. */
  shrug?: number;
  /** As duas mãos juntas neste ponto (x a partir do centro, sem espelhar). */
  together?: Point;
};

export type Held =
  | 'anilha'
  | 'anilha-w'
  | 'halter' // visto de ponta
  | 'halter-lado' // deitado, na linha do corpo
  | 'halter-martelo' // atravessado no antebraço
  | 'halter-em-pe'
  | 'pegador'
  | 'barra-frente'
  | 'barra-longa'
  | 'barra-t'
  | 'corda-naval'
  | 'corda';

type Common = {
  /** Partes paradas do aparelho: caminhos SVG. */
  scene?: string[];
  held?: Held;
  /** Roldana de onde sai o cabo. Na vista de frente, x é a distância até o centro. */
  pulley?: Point;
  /** O cabo prende no tornozelo em vez da mão. */
  cableOnFoot?: boolean;
  /** Rolo ou almofada que acompanha uma parte do corpo. */
  pad?: { at: 'foot' | 'knee' | 'shoulder' | 'hip'; offset: Point; kind?: 'rolo' | 'anilha' | 'plataforma' };
  /** Vai e volta com pausa (padrão), vai e volta sem pausa, ou ciclo contínuo. */
  mode?: 'rep' | 'swing' | 'loop';
  /** Afasta a câmera quando o movimento passa da cabeça. */
  tall?: boolean;
  /** Explica o ângulo ou o exemplo mostrado. */
  note?: string;
  seconds?: number;
  cues: string[];
  avoid: string;
};
export type ExerciseDemo = Common &
  (
    | { view: 'side'; poses: SidePose[]; elbow?: 1 | -1; onBack?: boolean; armOver?: boolean }
    | { view: 'front'; poses: FrontPose[]; elbow?: 1 | -1; lying?: boolean; bent?: boolean }
  );

const at = (x: number, y: number | null, mid?: Point): Limb => ({ to: [x, y], mid });
const turn = (upper: number, lower = upper): Limb => ({ turn: [upper, lower] });

// ---- peças usadas em mais de um exercício ----
const FLAT_BENCH = ['M44 117H122', 'M56 119V149M110 119V149'];
const LOW_MACHINE = ['M160 20H188V149H160Z'];
const SEAT = ['M72 123H112', 'M92 125V149'];
const FRONT_SEAT = ['M76 112H124', 'M100 114V149'];
const LYING_LEG = at(142, 146);
const STAND = { hip: [96, 78.1] as Point, lean: 0, leg: at(96, 146) };
const FRONT_LEG = at(12, 146);
const FRONT_SITTING = at(13, 146, [14, 112]);
/** Braços cruzados no peito, acompanhando o tronco. */
const crossed = (lean: number) => turn(35 - lean, 197 - lean);

/** Pedalada: oito pontos em volta do pedivela. */
const pedal = (step: number): Limb => {
  const a = (step / 8) * 2 * Math.PI;
  return at(108 + 11 * Math.sin(a), 126 - 11 * Math.cos(a));
};

/** Passada na esteira inclinada: metade do ciclo com o pé na lona, metade no ar. */
const beltY = (x: number) => 146 - (x - 36) * 0.16;
const step = (n: number): Limb => {
  const p = (n % 8) / 8;
  const onBelt = p < 0.5;
  const x = 98 + (onBelt ? 18 - 72 * p : -18 + 72 * (p - 0.5));
  return at(x, beltY(x) - 7 - (onBelt ? 0 : 10 * Math.sin((p - 0.5) * 2 * Math.PI)));
};
const NINE = [0, 1, 2, 3, 4, 5, 6, 7, 8];

export const EXERCISE_DEMOS: Record<string, ExerciseDemo> = {
  // ---------------- Peito ----------------
  'Supino reto com barra': {
    view: 'side',
    scene: FLAT_BENCH,
    held: 'anilha',
    poses: [
      { hip: [112, 106], lean: -90, arm: at(73, 62), leg: LYING_LEG },
      { hip: [112, 106], lean: -90, arm: at(83, 95, [82, 117]), leg: LYING_LEG },
    ],
    cues: ['Pés firmes no chão e costas apoiadas no banco.', 'Desça a barra devagar até o meio do peito.', 'Suba até esticar os braços, acima dos ombros.'],
    avoid: 'Não quique a barra no peito nem abra os cotovelos em linha com os ombros.',
  },
  'Supino inclinado com halteres': {
    view: 'side',
    scene: ['M66 104L112 130H124', 'M84 116V149M118 132V149'],
    held: 'halter',
    poses: [
      { hip: [112, 118], lean: -60, arm: at(78, 54.5), leg: at(142, 146) },
      { hip: [112, 118], lean: -60, arm: at(90, 86, [88, 108]), leg: at(142, 146) },
    ],
    cues: ['Banco inclinado, com cabeça e costas apoiadas.', 'Desça os halteres ao lado da parte de cima do peito.', 'Suba até esticar os braços, acima dos ombros.'],
    avoid: 'Não tire as costas do banco nem deixe os halteres baterem no alto.',
  },
  'Supino declinado com barra': {
    view: 'side',
    scene: ['M46 128L122 108', 'M60 126V149M112 112V149'],
    held: 'anilha',
    pad: { at: 'foot', offset: [-7, -6] },
    poses: [
      { hip: [112, 100], lean: -105, arm: at(74, 67), leg: at(152, 122), toe: 20 },
      { hip: [112, 100], lean: -105, arm: at(87, 95, [84, 118]), leg: at(152, 122), toe: 20 },
    ],
    cues: ['Prenda bem os pés no apoio antes de pegar a barra.', 'Desça a barra devagar até a parte de baixo do peito.', 'Suba até esticar os braços.'],
    avoid: 'Não faça sem alguém por perto: é difícil sair debaixo da barra.',
  },
  'Crucifixo reto': {
    view: 'front',
    lying: true,
    note: 'Visto de cima, deitado no banco',
    held: 'halter',
    poses: [
      { hip: 90, arm: at(8, 56, [20, 58]), leg: at(16, 128, [13, 118]) },
      { hip: 90, arm: turn(86, 96), leg: at(16, 128, [13, 118]) },
    ],
    cues: ['Comece com os halteres juntos, acima do peito.', 'Abra os braços devagar, com os cotovelos levemente dobrados.', 'Feche como se fosse dar um abraço.'],
    avoid: 'Não desça os halteres abaixo da linha do peito.',
  },
  Crossover: {
    view: 'front',
    held: 'pegador',
    pulley: [84, 14],
    scene: ['M12 10V149M188 10V149'],
    poses: [
      { hip: 82, arm: turn(82, 100), leg: at(14, 146) },
      { hip: 82, arm: turn(22, -28), leg: at(14, 146) },
    ],
    cues: ['De pé entre as polias, um passo à frente delas.', 'Traga as mãos para baixo e para a frente até se encontrarem.', 'Volte devagar, sentindo o peito abrir.'],
    avoid: 'Não dobre e estique os cotovelos: eles ficam levemente dobrados o tempo todo.',
  },
  'Peck deck (voador)': {
    view: 'front',
    held: 'pegador',
    pulley: [40, 12],
    scene: [...FRONT_SEAT, 'M60 12H140', 'M100 12V60'],
    poses: [
      { hip: 100, arm: turn(86, 96), leg: FRONT_SITTING },
      { hip: 100, arm: at(5, 68, [22, 72]), leg: FRONT_SITTING },
    ],
    cues: ['Costas e cabeça apoiadas, mãos na altura do peito.', 'Feche os braços na frente do corpo.', 'Volte devagar até sentir o peito alongar.'],
    avoid: 'Não deixe o peso puxar seus braços para trás de uma vez.',
  },
  'Flexão de braço': {
    view: 'side',
    elbow: 1,
    poses: [
      { hip: [93.3, 118.1], lean: 68.5, arm: at(133, 147), leg: at(30, 143), toe: 75 },
      { hip: [97.6, 135.6], lean: 83.5, arm: at(133, 147), leg: at(30, 143), toe: 75 },
    ],
    cues: ['Mãos um pouco mais abertas que os ombros.', 'Desça com o corpo reto, da cabeça ao calcanhar.', 'Empurre o chão até esticar os braços. Se precisar, apoie os joelhos.'],
    avoid: 'Não deixe o quadril cair nem os cotovelos abrirem demais.',
  },
  'Pullover com halter': {
    view: 'side',
    scene: FLAT_BENCH,
    held: 'halter',
    poses: [
      { hip: [112, 106], lean: -90, arm: turn(176, 184), leg: LYING_LEG },
      { hip: [112, 106], lean: -90, arm: turn(246, 262), leg: LYING_LEG },
    ],
    cues: ['Segure o halter com as duas mãos, acima do peito.', 'Leve para trás da cabeça, com os cotovelos levemente dobrados.', 'Volte pelo mesmo caminho.'],
    avoid: 'Não desça além do que seu ombro permite nem arqueie a lombar.',
  },

  // ---------------- Costas ----------------
  'Puxada frente': {
    view: 'front',
    elbow: 1,
    held: 'barra-frente',
    pulley: [0, 6],
    scene: FRONT_SEAT,
    poses: [
      { hip: 104, arm: at(38, 33), leg: FRONT_SITTING },
      { hip: 104, arm: at(38, 69), leg: FRONT_SITTING },
    ],
    cues: ['Segure a barra mais aberta que os ombros.', 'Puxe até perto da parte de cima do peito, com os cotovelos para baixo.', 'Volte devagar até esticar os braços.'],
    avoid: 'Não puxe por trás da nuca nem jogue o corpo para trás.',
  },
  'Puxada supinada': {
    view: 'side',
    elbow: 1,
    held: 'pegador',
    pulley: [102, 6],
    scene: ['M66 121H104', 'M84 123V149', 'M102 6H172V149'],
    poses: [
      { hip: [86, 112], lean: -4, arm: at(98, 31), leg: at(122, 146) },
      { hip: [86, 112], lean: -10, arm: at(97, 76), leg: at(122, 146) },
    ],
    cues: ['Palmas viradas para você, mãos na largura dos ombros.', 'Puxe até a parte de cima do peito, com os cotovelos perto do corpo.', 'Volte devagar até esticar os braços.'],
    avoid: 'Não use o balanço do tronco para puxar.',
  },
  'Barra fixa (pull-up)': {
    view: 'front',
    elbow: 1,
    held: 'barra-frente',
    scene: ['M30 18V149M170 18V149'],
    poses: [
      { hip: 95, arm: at(32, 20), leg: at(10, 145, [10, 126]) },
      { hip: 70, arm: at(32, 20), leg: at(10, 120, [10, 101]) },
    ],
    cues: ['Pendure-se com as mãos mais abertas que os ombros.', 'Suba até o queixo passar da barra.', 'Desça devagar até esticar os braços.'],
    avoid: 'Não balance as pernas nem solte o corpo de uma vez na descida.',
  },
  'Remada curvada com barra': {
    view: 'side',
    elbow: 1,
    held: 'anilha',
    poses: [
      { hip: [80, 84], lean: 52, arm: at(111, null), leg: at(98, 146) },
      { hip: [80, 84], lean: 52, arm: at(100, 84), leg: at(98, 146) },
    ],
    cues: ['Joelhos levemente dobrados, tronco inclinado e costas retas.', 'Puxe a barra até o abdômen, com os cotovelos para trás.', 'Desça devagar até esticar os braços.'],
    avoid: 'Não arredonde as costas nem suba o tronco para puxar.',
  },
  'Remada cavalinho': {
    view: 'side',
    elbow: 1,
    held: 'barra-t',
    poses: [
      { hip: [80, 84], lean: 48, arm: at(111, null), leg: at(98, 146) },
      { hip: [80, 84], lean: 48, arm: at(100, 82), leg: at(98, 146) },
    ],
    cues: ['Um pé de cada lado da barra, joelhos levemente dobrados.', 'Puxe até o peso chegar perto do peito.', 'Desça devagar, sem mexer o tronco.'],
    avoid: 'Não arredonde as costas nem use as pernas para dar impulso.',
  },
  'Remada baixa (cabo)': {
    view: 'side',
    held: 'pegador',
    pulley: [152, 98],
    scene: ['M36 124H88', 'M48 126V149M78 126V149M122 108V149', ...LOW_MACHINE],
    poses: [
      { hip: [56, 114], lean: 8, arm: at(104, 86), leg: at(116, 122), toe: -75 },
      { hip: [56, 114], lean: 0, arm: at(70, 100), leg: at(116, 122), toe: -75 },
    ],
    cues: ['Sente com o tronco reto e os joelhos um pouco dobrados.', 'Puxe até o abdômen, com os cotovelos perto do corpo.', 'Volte devagar até esticar os braços.'],
    avoid: 'Não balance o tronco para puxar o peso.',
  },
  'Remada unilateral com halter': {
    view: 'side',
    elbow: 1,
    held: 'halter-lado',
    scene: ['M34 124H128', 'M46 126V149M116 126V149'],
    poses: [
      { hip: [72, 84], lean: 75, arm: at(108, null), leg: at(66, 146), arm2: at(114, 117), leg2: at(44, 116, [74, 117]), toe2: 0 },
      { hip: [72, 84], lean: 75, arm: at(92, 88), leg: at(66, 146), arm2: at(114, 117), leg2: at(44, 116, [74, 117]), toe2: 0 },
    ],
    cues: ['Apoie um joelho e uma mão no banco, com as costas retas.', 'Puxe o halter em direção ao quadril.', 'Desça até esticar o braço. Depois troque de lado.'],
    avoid: 'Não gire o tronco para ajudar a subir o peso.',
  },
  'Hiperextensão lombar': {
    view: 'side',
    scene: ['M108 104L92 122', 'M100 114V149M40 149H112', 'M36 132L52 148'],
    poses: [
      { hip: [96, 94], lean: 45, arm: crossed(45), leg: at(48, 141), toe: -45 },
      { hip: [96, 94], lean: 112, arm: crossed(112), leg: at(48, 141), toe: -45 },
    ],
    cues: ['Apoio logo abaixo do quadril e braços cruzados no peito.', 'Desça dobrando o quadril, com as costas retas.', 'Suba até o corpo ficar em linha reta.'],
    avoid: 'Não passe da linha reta: jogar o tronco para trás força a lombar.',
  },
  'Levantamento terra': {
    view: 'side',
    held: 'anilha',
    seconds: 3.8,
    poses: [
      { hip: [75, 106], lean: 63, arm: at(111, null), leg: at(100, 146) },
      { hip: [82, 88], lean: 52, arm: at(111, null), leg: at(100, 146) },
      { hip: [100, 78.1], lean: 3, arm: at(108, null), leg: at(100, 146) },
    ],
    cues: ['Barra encostada na canela e braços esticados.', 'Costas retas do começo ao fim.', 'Suba com a barra rente às pernas até ficar em pé.'],
    avoid: 'Não puxe com as costas curvadas nem jogue o tronco para trás no final.',
  },

  // ---------------- Ombro ----------------
  'Desenvolvimento com halteres': {
    view: 'front',
    held: 'halter-lado',
    scene: [...FRONT_SEAT, 'M100 60V110'],
    poses: [
      { hip: 102, arm: turn(72, 176), leg: FRONT_SITTING },
      { hip: 102, arm: turn(160, 182), leg: FRONT_SITTING },
    ],
    cues: ['Costas apoiadas e halteres na altura das orelhas.', 'Empurre para cima até quase esticar os braços.', 'Desça devagar até a altura das orelhas.'],
    avoid: 'Não arqueie a lombar para empurrar o peso.',
  },
  'Desenvolvimento militar com barra': {
    view: 'front',
    tall: true,
    held: 'barra-longa',
    poses: [
      { hip: 82, arm: at(20, 52, [22, 70]), leg: FRONT_LEG },
      { hip: 82, arm: at(20, 3, [18, 25]), leg: FRONT_LEG },
    ],
    cues: ['Barra na altura da clavícula, abdômen e glúteos firmes.', 'Leve a cabeça um pouco para trás e empurre a barra para cima.', 'Desça devagar até a clavícula.'],
    avoid: 'Não incline o corpo para trás para empurrar.',
  },
  'Elevação lateral': {
    view: 'front',
    held: 'halter',
    poses: [
      { hip: 82, arm: turn(7, 13), leg: FRONT_LEG },
      { hip: 82, arm: turn(85, 78), leg: FRONT_LEG },
    ],
    cues: ['Em pé, halteres ao lado do corpo.', 'Suba os braços até a altura dos ombros, com o cotovelo levemente dobrado.', 'Desça devagar, sem soltar o peso.'],
    avoid: 'Não passe da altura dos ombros nem use o balanço do corpo.',
  },
  'Elevação frontal': {
    view: 'side',
    held: 'halter',
    poses: [
      { ...STAND, arm: turn(6, 12) },
      { ...STAND, arm: turn(84, 90) },
    ],
    cues: ['Em pé, halteres na frente das coxas.', 'Suba os braços para a frente até a altura dos ombros.', 'Desça devagar, sem balançar.'],
    avoid: 'Não jogue o tronco para trás para subir o peso.',
  },
  'Crucifixo invertido (posterior)': {
    view: 'front',
    bent: true,
    held: 'halter',
    note: 'De frente, com o tronco inclinado',
    poses: [
      { hip: 84, arm: turn(4, 0), leg: FRONT_LEG },
      { hip: 84, arm: turn(82, 76), leg: FRONT_LEG },
    ],
    cues: ['Incline o tronco para a frente, com as costas retas.', 'Abra os braços para os lados até a altura dos ombros.', 'Desça devagar, com os cotovelos levemente dobrados.'],
    avoid: 'Não levante o tronco nem use impulso.',
  },
  'Encolhimento de ombros': {
    view: 'front',
    held: 'halter',
    poses: [
      { hip: 82, arm: turn(6, 5), leg: FRONT_LEG },
      { hip: 82, arm: turn(6, 5), leg: FRONT_LEG, shrug: 7 },
    ],
    cues: ['Em pé, braços esticados ao lado do corpo.', 'Suba os ombros em direção às orelhas.', 'Segure um instante e desça devagar.'],
    avoid: 'Não gire os ombros nem dobre os cotovelos.',
  },
  'Remada alta': {
    view: 'front',
    held: 'barra-longa',
    poses: [
      { hip: 82, arm: at(15, 89.5), leg: FRONT_LEG },
      { hip: 82, arm: at(15, 61), leg: FRONT_LEG },
    ],
    cues: ['Segure a barra na largura dos ombros.', 'Puxe rente ao corpo, com os cotovelos guiando o movimento.', 'Pare quando os cotovelos chegarem perto da altura dos ombros.'],
    avoid: 'Não suba os cotovelos acima dos ombros. Se o ombro doer, troque de exercício.',
  },

  // ---------------- Bíceps ----------------
  'Rosca direta com barra': {
    view: 'side',
    held: 'anilha',
    poses: [
      { ...STAND, arm: turn(2, 14) },
      { ...STAND, arm: turn(6, 138) },
    ],
    cues: ['Em pé, cotovelos ao lado do corpo.', 'Suba a barra dobrando só os cotovelos.', 'Desça devagar até quase esticar os braços.'],
    avoid: 'Não balance o tronco nem leve os cotovelos para a frente.',
  },
  'Rosca alternada com halteres': {
    view: 'side',
    held: 'halter',
    mode: 'swing',
    seconds: 5.5,
    poses: [
      { ...STAND, arm: turn(6, 138), arm2: turn(2, 12) },
      { ...STAND, arm: turn(2, 12), arm2: turn(2, 12) },
      { ...STAND, arm: turn(2, 12), arm2: turn(6, 138) },
    ],
    cues: ['Em pé, um halter em cada mão.', 'Suba um braço de cada vez, virando a palma para cima.', 'Desça devagar antes de subir o outro.'],
    avoid: 'Não balance o corpo para ajudar.',
  },
  'Rosca martelo': {
    view: 'side',
    held: 'halter-martelo',
    poses: [
      { ...STAND, arm: turn(2, 8) },
      { ...STAND, arm: turn(6, 135) },
    ],
    cues: ['Palmas viradas uma para a outra, como quem segura um martelo.', 'Suba os halteres sem girar o punho.', 'Desça devagar, com os cotovelos parados.'],
    avoid: 'Não leve os cotovelos para a frente.',
  },
  'Rosca no cabo': {
    view: 'side',
    held: 'pegador',
    pulley: [148, 142],
    scene: ['M148 142V20H176V149H148'],
    poses: [
      { hip: [84, 78.1], lean: 0, leg: at(84, 146), arm: turn(4, 26) },
      { hip: [84, 78.1], lean: 0, leg: at(84, 146), arm: turn(6, 138) },
    ],
    cues: ['De frente para a polia baixa, cotovelos ao lado do corpo.', 'Puxe até perto dos ombros.', 'Volte devagar, sem deixar o peso bater.'],
    avoid: 'Não incline o corpo para trás.',
  },
  'Rosca scott': {
    view: 'side',
    held: 'anilha-w',
    armOver: true,
    scene: ['M82 90L112 118', 'M104 112V149', 'M52 123H82', 'M66 125V149'],
    poses: [
      { hip: [68, 113], lean: 14, arm: turn(48, 60), leg: at(100, 146) },
      { hip: [68, 113], lean: 14, arm: turn(48, 158), leg: at(100, 146) },
    ],
    cues: ['Apoie toda a parte de trás dos braços na almofada.', 'Suba a barra até perto dos ombros.', 'Desça devagar, sem esticar com tranco.'],
    avoid: 'Não tire os braços da almofada nem solte o peso no final.',
  },
  'Rosca concentrada': {
    view: 'side',
    held: 'halter',
    scene: ['M46 123H88', 'M66 125V149'],
    poses: [
      { hip: [68, 113], lean: 42, arm: turn(12, 8), leg: at(104, 146), arm2: at(96, 108) },
      { hip: [68, 113], lean: 42, arm: turn(12, 146), leg: at(104, 146), arm2: at(96, 108) },
    ],
    cues: ['Sentado, apoie o cotovelo na parte de dentro da coxa.', 'Suba o halter em direção ao ombro.', 'Desça até quase esticar. Depois troque de braço.'],
    avoid: 'Não use o tronco para puxar o peso.',
  },

  // ---------------- Tríceps ----------------
  'Tríceps corda': {
    view: 'side',
    held: 'pegador',
    pulley: [122, 12],
    scene: ['M122 12H168V149'],
    poses: [
      { hip: [84, 79], lean: 10, leg: at(88, 146), arm: turn(2, 112) },
      { hip: [84, 79], lean: 10, leg: at(88, 146), arm: turn(2, 10) },
    ],
    cues: ['Cotovelos colados ao corpo.', 'Empurre a corda para baixo até esticar os braços.', 'Volte devagar até o antebraço passar um pouco da horizontal.'],
    avoid: 'Não deixe os cotovelos subirem com a corda.',
  },
  'Tríceps testa': {
    view: 'side',
    scene: FLAT_BENCH,
    held: 'anilha-w',
    poses: [
      { hip: [112, 106], lean: -90, arm: turn(186, 184), leg: LYING_LEG },
      { hip: [112, 106], lean: -90, arm: turn(188, 284), leg: LYING_LEG },
    ],
    cues: ['Deitado, braços esticados acima dos ombros.', 'Dobre só os cotovelos, levando a barra em direção à testa.', 'Estique os braços sem mexer os cotovelos.'],
    avoid: 'Não desça rápido: a barra passa perto do rosto.',
  },
  'Tríceps francês': {
    view: 'side',
    held: 'halter',
    scene: SEAT,
    poses: [
      { hip: [92, 112], lean: 0, arm: turn(172, 182), leg: at(126, 146) },
      { hip: [92, 112], lean: 0, arm: turn(172, 304), leg: at(126, 146) },
    ],
    cues: ['Segure o halter com as duas mãos, acima da cabeça.', 'Desça atrás da cabeça, dobrando só os cotovelos.', 'Suba até esticar os braços.'],
    avoid: 'Não abra os cotovelos nem arqueie a lombar.',
  },
  'Tríceps coice': {
    view: 'side',
    held: 'halter-martelo',
    scene: ['M34 124H128', 'M46 126V149M116 126V149'],
    poses: [
      { hip: [72, 84], lean: 75, arm: turn(-78, 4), leg: at(66, 146), arm2: at(114, 117), leg2: at(44, 116, [74, 117]) },
      { hip: [72, 84], lean: 75, arm: turn(-78, -82), leg: at(66, 146), arm2: at(114, 117), leg2: at(44, 116, [74, 117]) },
    ],
    cues: ['Tronco inclinado e braço colado ao corpo.', 'Estique o cotovelo, levando o halter para trás.', 'Volte devagar, sem mexer o ombro.'],
    avoid: 'Não balance o braço inteiro: só o antebraço se move.',
  },
  'Supino fechado': {
    view: 'side',
    scene: FLAT_BENCH,
    held: 'anilha',
    poses: [
      { hip: [112, 106], lean: -90, arm: at(73, 62), leg: LYING_LEG },
      { hip: [112, 106], lean: -90, arm: at(87, 95, [92, 113]), leg: LYING_LEG },
    ],
    cues: ['Mãos na largura dos ombros, mais fechadas que no supino comum.', 'Desça até a parte de baixo do peito, com os cotovelos perto do corpo.', 'Suba até esticar os braços.'],
    avoid: 'Não junte demais as mãos: isso força os punhos.',
  },
  'Mergulho no banco': {
    view: 'side',
    elbow: 1,
    scene: ['M30 115H68', 'M38 117V149M60 117V149'],
    poses: [
      { hip: [74, 108], lean: -6, arm: at(62, 112), leg: at(128, 145), toe: -60 },
      { hip: [80, 129], lean: -6, arm: at(62, 112), leg: at(128, 145), toe: -60 },
    ],
    cues: ['Mãos na beirada de um banco firme, quadril perto dele.', 'Desça dobrando os cotovelos para trás.', 'Suba empurrando o banco. Com os joelhos dobrados fica mais fácil.'],
    avoid: 'Não desça além de os cotovelos ficarem na altura dos ombros.',
  },

  // ---------------- Perna ----------------
  'Agachamento livre': {
    view: 'side',
    onBack: true,
    held: 'anilha',
    seconds: 3.6,
    poses: [
      { hip: [102, 78.1], lean: 8, arm: turn(0), leg: at(100, 146) },
      { hip: [80, 115], lean: 44, arm: turn(0), leg: at(100, 146) },
    ],
    cues: ['Pés na largura dos ombros, calcanhar sempre no chão.', 'Desça levando o quadril para trás, com as costas firmes.', 'Suba empurrando o chão, com a barra sobre o meio do pé.'],
    avoid: 'Não deixe os joelhos caírem para dentro nem arredonde as costas.',
  },
  'Leg press 45°': {
    view: 'side',
    scene: ['M36 92L62 130H84', 'M56 124V149M20 149H170', 'M92 138L172 58'],
    pad: { at: 'foot', offset: [6, -6], kind: 'plataforma' },
    poses: [
      { hip: [72, 119], lean: -38, arm: at(76, 119), leg: at(118.4, 72.6), toe: -135 },
      { hip: [72, 119], lean: -38, arm: at(76, 119), leg: at(106, 85), toe: -135 },
    ],
    cues: ['Costas e quadril bem apoiados, pés na largura dos ombros.', 'Desça a plataforma até os joelhos dobrarem perto de 90 graus.', 'Empurre com o pé inteiro, sem travar os joelhos.'],
    avoid: 'Não deixe o quadril sair do banco nem os joelhos caírem para dentro.',
  },
  'Cadeira extensora': {
    view: 'side',
    scene: ['M54 60L62 114H104', 'M78 116V149M50 149H110'],
    pad: { at: 'foot', offset: [7, -5] },
    poses: [
      { hip: [74, 104], lean: -8, arm: at(78, 107), leg: turn(90, 4) },
      { hip: [74, 104], lean: -8, arm: at(78, 107), leg: turn(90, 82) },
    ],
    cues: ['Costas apoiadas e joelhos alinhados com o eixo do aparelho.', 'Estique as pernas até quase ficarem retas.', 'Desça devagar, sem deixar o peso bater.'],
    avoid: 'Não chute o peso nem tire o quadril do banco.',
  },
  'Mesa flexora': {
    view: 'side',
    scene: ['M66 114H150', 'M80 116V149M136 116V149'],
    pad: { at: 'foot', offset: [-1, -8] },
    poses: [
      { hip: [98, 104], lean: 90, arm: at(150, 122), leg: turn(-90, -90), toe: 90 },
      { hip: [98, 104], lean: 90, arm: at(150, 122), leg: turn(-90, -178), toe: 178 },
    ],
    cues: ['De bruços, com o rolo logo acima do calcanhar.', 'Dobre os joelhos, trazendo o rolo em direção ao glúteo.', 'Desça devagar até quase esticar as pernas.'],
    avoid: 'Não levante o quadril do banco.',
  },
  'Afundo com halteres': {
    view: 'side',
    held: 'halter-lado',
    poses: [
      { hip: [98, 88], lean: 2, arm: at(100, null), leg: at(128, 146), leg2: at(66, 138), toe2: 42 },
      { hip: [98, 109.5], lean: 4, arm: at(101, null), leg: at(128, 146), leg2: at(66, 138), toe2: 42 },
    ],
    cues: ['Um passo grande à frente, tronco reto.', 'Desça até os dois joelhos dobrarem perto de 90 graus.', 'Suba empurrando com o pé da frente. Depois troque a perna.'],
    avoid: 'Não bata o joelho de trás no chão nem deixe o da frente cair para dentro.',
  },
  'Agachamento búlgaro': {
    view: 'side',
    held: 'halter-lado',
    scene: ['M24 118H62', 'M32 120V149M54 120V149'],
    poses: [
      { hip: [100, 84], lean: 6, arm: at(104, null), leg: at(120, 146), leg2: at(52, 109), toe2: 160 },
      { hip: [94, 110], lean: 18, arm: at(106, null), leg: at(120, 146), leg2: at(52, 109), toe2: 160 },
    ],
    cues: ['Peito do pé de trás apoiado no banco.', 'Desça dobrando a perna da frente, com o tronco firme.', 'Suba empurrando com o pé da frente. Depois troque a perna.'],
    avoid: 'Não deixe o joelho da frente cair para dentro.',
  },
  'Stiff (levantamento romeno)': {
    view: 'side',
    held: 'anilha',
    poses: [
      { hip: [100, 78.1], lean: 3, arm: at(108, null), leg: at(100, 146) },
      { hip: [82, 82.5], lean: 70, arm: at(112, null), leg: at(100, 146) },
    ],
    cues: ['Em pé, barra encostada nas coxas.', 'Leve o quadril para trás e desça a barra rente às pernas.', 'Pare quando sentir alongar atrás da coxa e volte.'],
    avoid: 'Não arredonde as costas nem dobre muito os joelhos.',
  },
  'Cadeira adutora': {
    view: 'front',
    scene: [...FRONT_SEAT, 'M100 56V110'],
    pad: { at: 'knee', offset: [-9, 0] },
    poses: [
      { hip: 102, arm: at(24, 104), leg: at(38, 146, [36, 112]) },
      { hip: 102, arm: at(24, 104), leg: at(15, 146, [14, 112]) },
    ],
    cues: ['Costas apoiadas e almofadas na parte de dentro das coxas.', 'Feche as pernas devagar.', 'Volte controlando, até onde for confortável.'],
    avoid: 'Não deixe o peso abrir suas pernas de uma vez.',
  },
  'Panturrilha em pé': {
    view: 'side',
    tall: true,
    scene: ['M104 146H134V149H104Z', 'M150 -14V149'],
    pad: { at: 'shoulder', offset: [2, -10], kind: 'plataforma' },
    poses: [
      { hip: [96.8, 77], lean: 0, arm: at(112, 20), leg: at(96.8, 144.5), toe: -15 },
      { hip: [100, 63.5], lean: 0, arm: at(115, 6.5), leg: at(100, 131), toe: 50 },
    ],
    cues: ['Só a ponta dos pés no degrau, joelhos quase retos.', 'Suba o máximo que conseguir na ponta dos pés.', 'Desça devagar, até o calcanhar passar um pouco do degrau.'],
    avoid: 'Não faça movimentos curtos e rápidos nem dobre os joelhos.',
  },
  'Panturrilha sentado': {
    view: 'side',
    scene: ['M42 119H82', 'M60 121V149', 'M106 146H134V149H106Z'],
    pad: { at: 'knee', offset: [0, -11] },
    poses: [
      { hip: [66, 109], lean: 0, arm: at(94, 94), leg: at(98.2, 144), toe: -15 },
      { hip: [66, 109], lean: 0, arm: at(95, 86), leg: at(101, 131.5), toe: 45 },
    ],
    cues: ['Almofada sobre as coxas, perto dos joelhos.', 'Suba os calcanhares o máximo que conseguir.', 'Desça devagar até sentir a panturrilha alongar.'],
    avoid: 'Não use impulso nem solte o peso na descida.',
  },

  // ---------------- Glúteo ----------------
  'Agachamento sumô': {
    view: 'front',
    held: 'halter-em-pe',
    poses: [
      { hip: 88, arm: at(4, 94), leg: at(34, 146) },
      { hip: 108, arm: at(4, 114), leg: at(34, 146) },
    ],
    cues: ['Pés bem afastados, com as pontas viradas para fora.', 'Desça com o tronco reto e os joelhos na direção dos pés.', 'Suba apertando os glúteos. Pode fazer sem peso.'],
    avoid: 'Não deixe os joelhos caírem para dentro.',
  },
  'Elevação pélvica': {
    view: 'side',
    scene: ['M28 118H66', 'M36 120V149M58 120V149'],
    pad: { at: 'hip', offset: [4, -12], kind: 'anilha' },
    poses: [
      { shoulder: [62, 108], lean: -58, arm: at(92, 112), leg: at(130, 146) },
      { shoulder: [62, 108], lean: -90, arm: at(98, 98), leg: at(130, 146) },
    ],
    cues: ['Costas no banco e barra apoiada no quadril, com proteção.', 'Suba o quadril até o tronco ficar reto, apertando os glúteos.', 'Desça devagar. Em casa, faça sem peso, com as costas no chão.'],
    avoid: 'Não arqueie a lombar no alto: quem sobe é o quadril.',
  },
  'Abdução de quadril (máquina)': {
    view: 'front',
    scene: [...FRONT_SEAT, 'M100 56V110'],
    pad: { at: 'knee', offset: [9, 0] },
    poses: [
      { hip: 102, arm: at(24, 104), leg: at(11, 146, [10, 112]) },
      { hip: 102, arm: at(24, 104), leg: at(36, 146, [34, 112]) },
    ],
    cues: ['Costas apoiadas e almofadas do lado de fora das coxas.', 'Abra as pernas até onde for confortável.', 'Volte devagar, sem deixar o peso bater.'],
    avoid: 'Não balance o tronco para abrir as pernas.',
  },
  'Coice na polia (glúteo)': {
    view: 'side',
    pulley: [146, 140],
    cableOnFoot: true,
    scene: ['M146 20V149H178V20Z'],
    poses: [
      { hip: [92, 80], lean: 18, arm: at(142, 62), leg: turn(22, 6), leg2: at(90, 146), toe: -6 },
      { hip: [92, 80], lean: 24, arm: at(142, 62), leg: turn(-28, -38), leg2: at(90, 146), toe: 35 },
    ],
    cues: ['Segure no aparelho, com o tronco levemente inclinado.', 'Leve a perna para trás, apertando o glúteo.', 'Volte devagar. Depois troque a perna.'],
    avoid: 'Não arqueie a lombar para subir mais a perna.',
  },

  // ---------------- Core ----------------
  'Prancha abdominal': {
    view: 'side',
    seconds: 4,
    note: 'Fique parado nesta posição',
    poses: [
      { hip: [97, 132], lean: 80, arm: at(158, 147, [136, 147]), leg: at(30, 143), toe: 75 },
      { hip: [97, 131.4], lean: 80.4, arm: at(158, 147, [136, 147]), leg: at(30, 143), toe: 75 },
    ],
    cues: ['Antebraços no chão, com os cotovelos embaixo dos ombros.', 'Corpo em linha reta, da cabeça ao calcanhar.', 'Contraia o abdômen e continue respirando.'],
    avoid: 'Não deixe o quadril cair nem levantar demais.',
  },
  'Prancha lateral': {
    view: 'side',
    seconds: 4,
    note: 'De frente para você. Fique parado nesta posição',
    armOver: true,
    poses: [
      { hip: [96, 129], lean: 77, arm: at(142, 147, [136, 145]), arm2: at(100, 122, [118, 101]), leg: at(30, 144), toe: 60 },
      { hip: [96, 128.4], lean: 77.4, arm: at(142, 147, [136, 145]), arm2: at(100, 121.4, [118, 100.4]), leg: at(30, 144), toe: 60 },
    ],
    cues: ['De lado, com o cotovelo embaixo do ombro.', 'Suba o quadril até o corpo ficar em linha reta.', 'Segure respirando. Depois troque de lado.'],
    avoid: 'Não deixe o quadril cair nem o corpo girar para a frente.',
  },
  'Abdominal supra': {
    view: 'side',
    poses: [
      { hip: [98, 140], lean: -90, arm: crossed(-90), leg: at(140, 146) },
      { hip: [98, 140], lean: -62, arm: crossed(-62), leg: at(140, 146) },
    ],
    cues: ['Deitado, joelhos dobrados e braços cruzados no peito.', 'Tire os ombros do chão, soltando o ar.', 'Desça devagar, sem relaxar o abdômen.'],
    avoid: 'Não puxe o pescoço nem suba o tronco inteiro.',
  },
  'Elevação de pernas': {
    view: 'side',
    poses: [
      { hip: [86, 140], lean: -90, arm: turn(94, 90), leg: turn(97, 97), toe: -80 },
      { hip: [86, 140], lean: -90, arm: turn(94, 90), leg: turn(172, 172), toe: -165 },
    ],
    cues: ['Deitado, braços ao lado do corpo e lombar encostada no chão.', 'Suba as pernas juntas até apontarem para cima.', 'Desça devagar, sem encostar os pés no chão.'],
    avoid: 'Se a lombar sair do chão, desça menos ou dobre os joelhos.',
  },
  'Abdominal bicicleta': {
    view: 'side',
    mode: 'swing',
    seconds: 3,
    poses: [
      { hip: [92, 140], lean: -64, arm: turn(168, 262), leg: turn(152, 70), leg2: turn(104, 100), toe: -30, toe2: -75 },
      { hip: [92, 140], lean: -64, arm: turn(186, 270), leg: turn(104, 100), leg2: turn(152, 70), toe: -75, toe2: -30 },
    ],
    cues: ['Mãos ao lado da cabeça e ombros fora do chão.', 'Leve um cotovelo em direção ao joelho do lado contrário.', 'Troque de lado devagar, como quem pedala.'],
    avoid: 'Não puxe a cabeça com as mãos.',
  },
  'Rotação de tronco no cabo': {
    view: 'front',
    held: 'pegador',
    pulley: [-86, 56],
    scene: ['M14 20V149'],
    poses: [
      { hip: 82, arm: turn(0), leg: at(18, 146), together: [-40, 56] },
      { hip: 82, arm: turn(0), leg: at(18, 146), together: [40, 56] },
    ],
    cues: ['De lado para a polia, braços esticados na altura do peito.', 'Gire o tronco levando as mãos para o outro lado.', 'Volte devagar. Depois troque de lado.'],
    avoid: 'Não puxe só com os braços: quem gira é o tronco.',
  },

  // ---------------- Cardio ----------------
  'Esteira - caminhada inclinada': {
    view: 'side',
    tall: true,
    mode: 'loop',
    seconds: 1.5,
    scene: ['M32 149L160 129', 'M156 130L164 60H146', 'M40 149H170'],
    poses: NINE.map((n) => ({
      hip: [96, 66] as Point,
      lean: 6,
      arm: turn(-26 * Math.cos((n / 4) * Math.PI), 22 - 26 * Math.cos((n / 4) * Math.PI)),
      arm2: turn(26 * Math.cos((n / 4) * Math.PI), 22 + 26 * Math.cos((n / 4) * Math.PI)),
      leg: step(n),
      leg2: step(n + 4),
      toe: n % 8 > 4 ? 20 : -9,
      toe2: (n + 4) % 8 > 4 ? 20 : -9,
    })),
    cues: ['Comece plano e aumente a inclinação aos poucos.', 'Tronco firme, olhando para a frente.', 'Solte os braços e mantenha um ritmo em que ainda consiga falar.'],
    avoid: 'Não se pendure no apoio nem desça com a esteira ligada.',
  },
  'Bicicleta ergométrica': {
    view: 'side',
    mode: 'loop',
    seconds: 1.4,
    scene: ['M70 90H94', 'M82 92L90 146M108 126L134 146M108 126L88 126M108 126L136 80L128 72', 'M62 149H156', 'M108 114a12 12 0 1 0 .1 0'],
    poses: NINE.map((n) => ({ hip: [84, 80] as Point, lean: 24, arm: at(130, 74), leg: pedal(n), leg2: pedal(n + 4), toe: 8, toe2: 8 })),
    cues: ['Ajuste o banco: o joelho fica quase reto com o pedal embaixo.', 'Costas firmes e ombros soltos.', 'Pedale em ritmo constante, sem o quadril balançar.'],
    avoid: 'Não pedale com o banco baixo demais: força os joelhos.',
  },
  'Corda naval (battle rope)': {
    view: 'side',
    held: 'corda-naval',
    mode: 'swing',
    seconds: 0.9,
    poses: [
      { hip: [70, 96], lean: 28, arm: turn(62, 104), arm2: turn(20, 52), leg: at(84, 146) },
      { hip: [70, 96], lean: 28, arm: turn(20, 52), arm2: turn(62, 104), leg: at(84, 146) },
    ],
    cues: ['Joelhos dobrados, costas retas e abdômen firme.', 'Suba e desça um braço de cada vez, fazendo ondas na corda.', 'Mantenha o ritmo e continue respirando.'],
    avoid: 'Não curve as costas quando cansar: pare e descanse.',
  },
  'HIIT em circuito (bodyweight)': {
    view: 'front',
    tall: true,
    mode: 'swing',
    seconds: 1.2,
    note: 'Exemplo de movimento: polichinelo',
    poses: [
      { hip: 82, arm: turn(12, 8), leg: at(9, 146) },
      { hip: 80, arm: turn(150, 168), leg: at(26, 142) },
    ],
    cues: ['Alterne exercícios com o peso do corpo, como polichinelo, agachamento e flexão.', 'Faça cada um por um tempo curto e descanse entre eles.', 'Caia com os joelhos levemente dobrados.'],
    avoid: 'Não perca a técnica para ir mais rápido: diminua o ritmo.',
  },
  'Remo ergométrico': {
    view: 'side',
    held: 'pegador',
    pulley: [168, 98],
    seconds: 3.2,
    scene: ['M34 131H160', 'M44 133V149M150 133V149', 'M172 80a20 20 0 1 0 .1 0', 'M132 110L148 130'],
    poses: [
      { hip: [104, 119], lean: 18, arm: at(156, 98), leg: at(134, 122), toe: -50 },
      { hip: [76, 119], lean: 12, arm: at(125, 96), leg: at(134, 122), toe: -50 },
      { hip: [69, 119], lean: -14, arm: at(76, 98), leg: at(134, 122), toe: -50 },
    ],
    cues: ['Comece empurrando com as pernas, braços esticados.', 'Depois incline o tronco e puxe até o abdômen.', 'Volte na ordem contrária: braços, tronco e pernas.'],
    avoid: 'Não puxe com os braços antes de esticar as pernas nem curve as costas.',
  },
  'Pular corda': {
    view: 'front',
    held: 'corda',
    mode: 'loop',
    seconds: 0.9,
    tall: true,
    poses: [
      { hip: 83, arm: turn(28, 64), leg: at(8, 146) },
      { hip: 83, arm: turn(28, 64), leg: at(8, 146) },
      { hip: 73, arm: turn(28, 64), leg: at(8, 137) },
      { hip: 83, arm: turn(28, 64), leg: at(8, 146) },
      { hip: 83, arm: turn(28, 64), leg: at(8, 146) },
    ],
    cues: ['Cotovelos perto do corpo: quem gira a corda são os punhos.', 'Pulos baixos, só o suficiente para a corda passar.', 'Caia na ponta dos pés, com os joelhos levemente dobrados.'],
    avoid: 'Não pule alto nem caia com o pé inteiro.',
  },
};

const BY_NAME = new Map(Object.entries(EXERCISE_DEMOS).map(([name, demo]) => [normalizeText(name), demo]));

export function demoFor(name?: string | null): ExerciseDemo | undefined {
  return name ? BY_NAME.get(normalizeText(name)) : undefined;
}

const MODE_SECONDS = { rep: 3.4, swing: 3, loop: 1.4 };

/** Instante da pose (0 a 1) depois de `elapsed` segundos. */
export function phaseAt(demo: ExerciseDemo, elapsed: number) {
  const mode = demo.mode ?? 'rep';
  const total = demo.seconds ?? MODE_SECONDS[mode];
  const p = (elapsed % total) / total;
  const ease = (x: number) => (1 - Math.cos(Math.PI * x)) / 2;
  if (mode === 'loop') return p;
  if (mode === 'swing') return ease(p * 2);
  // Pausa curta em cada ponta; a volta é um pouco mais lenta que a ida.
  if (p < 0.08) return 0;
  if (p < 0.46) return ease((p - 0.08) / 0.38);
  if (p < 0.56) return 1;
  return 1 - ease((p - 0.56) / 0.44);
}

/** Pose que representa o exercício parado, em miniaturas. */
export const stillPhase = (demo: ExerciseDemo) => (demo.mode === 'loop' ? 0.25 : demo.mode === 'swing' ? 0 : 1);
