'use client';

import { useEffect, useState } from 'react';
import { MASCOT_LOOKS, MascotShapes, ShirtDumbbell, type MascotLook } from '@/components/ui/mascot';
import { EXERCISE_DEMOS, phaseAt, type ExerciseDemo, type FrontPose, type Limb, type Point, type SidePose } from '@/lib/exercise-demos';

type SideDemo = Extract<ExerciseDemo, { view: 'side' }>;
type FrontDemo = Extract<ExerciseDemo, { view: 'front' }>;
/** Membro já calculado: começo, articulação do meio e ponta. */
type Bones = [Point, Point, Point];

// Os cabelos se revezam na ordem da lista; o mesmo exercício tem sempre o mesmo boneco.
// O salto de 2 a cada volta deixa os quatro exercícios da página inicial com cabelos diferentes.
const LOOKS = new Map<ExerciseDemo, MascotLook>(
  Object.values(EXERCISE_DEMOS).map((demo, i) => [demo, MASCOT_LOOKS[(i + 2 * Math.floor(i / MASCOT_LOOKS.length)) % MASCOT_LOOKS.length]]),
);
const lookOf = (demo: ExerciseDemo) => LOOKS.get(demo) ?? 'simples';

const LEG = 34;
const FRONT_LEG = 32.3;
const ARM = 22;
const TORSO = 40;

const BODY = 'hsl(var(--accent))';
const SHIRT = 'hsl(var(--foreground))';
const GEAR = 'hsl(var(--muted-foreground))';
const SOFT = 'hsl(var(--foreground) / 0.22)';
const HOLE = 'hsl(var(--card))';

const rad = (deg: number) => (deg * Math.PI) / 180;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mixP = (a: Point, b: Point, t: number): Point => [mix(a[0], b[0], t), mix(a[1], b[1], t)];
const go = (from: Point, deg: number, len: number): Point => [from[0] + len * Math.sin(rad(deg)), from[1] + len * Math.cos(rad(deg))];
const line = (...pts: Point[]) => 'M' + pts.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L');
const place = (p: Point, deg = 0) => `translate(${p[0].toFixed(1)} ${p[1].toFixed(1)}) rotate(${deg.toFixed(1)})`;

/** Articulação do meio entre `a` e `b`; `side` diz para que lado ela dobra. */
function joint(a: Point, b: Point, len: number, side: number): Point {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const full = Math.hypot(dx, dy) || 0.001;
  // Membro quase esticado aparece reto: sem isso, 1% de folga já parece um joelho dobrado.
  const slack = Math.min(1, Math.max(0, 1 - full / (2 * len)) / 0.05);
  const off = Math.sqrt(Math.max(0, len * len - (full * full) / 4)) * slack * side;
  return [(a[0] + b[0]) / 2 - (dy / full) * off, (a[1] + b[1]) / 2 + (dx / full) * off];
}

function endOf(limb: Extract<Limb, { to: unknown }>, from: Point, len: number): Point {
  const [x, y] = limb.to;
  return [x, y ?? from[1] + Math.sqrt(Math.max(0, (2 * len - 0.02) ** 2 - (x - from[0]) ** 2))];
}

/** Membro entre duas poses. `froms` são as origens nas duas poses e agora. */
function bones(a: Limb, b: Limb, k: number, froms: Bones, len: number, side: number): Bones {
  const [fa, fb, from] = froms;
  if ('turn' in a && 'turn' in b) {
    const mid = go(from, mix(a.turn[0], b.turn[0], k), len);
    return [from, mid, go(mid, mix(a.turn[1], b.turn[1], k), len)];
  }
  const solve = (limb: Limb, f: Point): Bones => {
    if ('turn' in limb) {
      const mid = go(f, limb.turn[0], len);
      return [f, mid, go(mid, limb.turn[1], len)];
    }
    const end = endOf(limb, f, len);
    return [f, limb.mid ?? joint(f, end, len, side), end];
  };
  const [, midA, endA] = solve(a, fa);
  const [, midB, endB] = solve(b, fb);
  const hanging = 'to' in a && 'to' in b && a.to[1] === null && b.to[1] === null;
  const end = hanging ? endOf({ to: [mix(endA[0], endB[0], k), null] }, from, len) : mixP(endA, endB, k);
  const free = 'to' in a && 'to' in b && !a.mid && !b.mid;
  return [from, free ? joint(from, end, len, side) : mixP(midA, midB, k), end];
}

/** As duas poses vizinhas do instante `t` e a distância entre elas. */
function between<T>(poses: T[], t: number): [T, T, number] {
  const at = Math.min(Math.max(t, 0), 0.9999) * (poses.length - 1);
  const i = Math.floor(at);
  return [poses[i], poses[i + 1], at - i];
}

function Head({ at, turn = 0, side, look }: { at: Point; turn?: number; side?: boolean; look: MascotLook }) {
  return (
    <g transform={`${place(at, turn)} scale(0.58) translate(-50 -51)`}>
      <MascotShapes side={side} look={look} />
    </g>
  );
}

function Plate({ at, r = 16 }: { at: Point; r?: number }) {
  return (
    <g transform={place(at)}>
      <circle r={r} fill={SOFT} stroke={GEAR} strokeWidth="3" />
      <circle r="3.5" fill={GEAR} />
    </g>
  );
}

function Dumbbell({ at, turn }: { at: Point; turn: number }) {
  return (
    <g transform={place(at, turn)} stroke={GEAR}>
      <path d="M-9 0H9" strokeWidth="3" />
      <path d="M-9 -5V5M9 -5V5" strokeWidth="6" />
    </g>
  );
}

const DumbbellEnd = ({ at }: { at: Point }) => <circle cx={at[0]} cy={at[1]} r="6.5" fill={HOLE} stroke={GEAR} strokeWidth="4.5" />;

const Scene = ({ paths }: { paths?: string[] }) => (
  <>
    {paths?.map((d) => (
      <path key={d} d={d} stroke={SOFT} strokeWidth="6" />
    ))}
  </>
);

function Pad({ demo, spots }: { demo: ExerciseDemo; spots: Record<string, Point> }) {
  if (!demo.pad) return null;
  const { at, offset, kind = 'rolo' } = demo.pad;
  const p: Point = [spots[at][0] + offset[0], spots[at][1] + offset[1]];
  if (kind === 'anilha') return <Plate at={p} />;
  if (kind === 'plataforma')
    return at === 'foot' ? (
      <path d="M-15 -15L13 13" transform={place(p)} stroke={GEAR} strokeWidth="6" />
    ) : (
      <path d={`M-10 0H8M8 0H${(150 - p[0]).toFixed(1)}`} transform={place(p)} stroke={GEAR} strokeWidth="6" />
    );
  return <circle cx={p[0]} cy={p[1]} r="5.5" fill={GEAR} />;
}

/** O que está na mão, na vista de lado. */
function SideHeld({ demo, arm }: { demo: SideDemo; arm: Bones }) {
  const [, elbow, hand] = arm;
  const fore = (Math.atan2(hand[1] - elbow[1], hand[0] - elbow[0]) * 180) / Math.PI;
  switch (demo.held) {
    case 'anilha':
      return <Plate at={hand} />;
    case 'anilha-w':
      return <Plate at={hand} r={10} />;
    case 'halter':
      return <DumbbellEnd at={hand} />;
    case 'halter-lado':
      return <Dumbbell at={hand} turn={0} />;
    case 'halter-martelo':
      return <Dumbbell at={hand} turn={fore + 90} />;
    case 'barra-t': {
      const base: Point = [22, 146];
      const angle = Math.atan2(hand[1] - base[1], hand[0] - base[0]);
      const end: Point = [hand[0] + 26 * Math.cos(angle), hand[1] + 26 * Math.sin(angle)];
      const disc: Point = [hand[0] + 17 * Math.cos(angle), hand[1] + 17 * Math.sin(angle)];
      return (
        <>
          <path d={line(base, end)} stroke={GEAR} strokeWidth="4" />
          <path d="M0 -15V15" transform={place(disc, (angle * 180) / Math.PI)} stroke={GEAR} strokeWidth="8" />
        </>
      );
    }
    default:
      return null;
  }
}

/** Corda da mão até o chão, com uma onda que acompanha a altura da mão. */
function wave(hand: Point) {
  const lift = (hand[1] - 84) * 0.9;
  return `M${hand[0].toFixed(1)} ${hand[1].toFixed(1)}Q${hand[0] + 16} ${(112 - lift).toFixed(1)} 138 ${(128 + lift * 0.4).toFixed(1)}T192 147`;
}

function SideDrawing({ demo, t }: { demo: SideDemo; t: number }) {
  const [a, b, k] = between<SidePose>(demo.poses, t);
  const lean = mix(a.lean, b.lean, k);
  const up = (p: SidePose, deg: number): [Point, Point] => {
    const along: Point = [TORSO * Math.sin(rad(deg)), -TORSO * Math.cos(rad(deg))];
    if (p.shoulder) return [[p.shoulder[0] - along[0], p.shoulder[1] - along[1]], p.shoulder];
    const hip = p.hip ?? [100, 78];
    return [hip, [hip[0] + along[0], hip[1] + along[1]]];
  };
  const [hipA, shoulderA] = up(a, a.lean);
  const [hipB, shoulderB] = up(b, b.lean);
  const [hip, shoulder] = up(
    a.shoulder && b.shoulder ? { ...a, shoulder: mixP(a.shoulder, b.shoulder, k) } : { ...a, shoulder: undefined, hip: mixP(hipA, hipB, k) },
    lean,
  );
  const shoulders: Bones = [shoulderA, shoulderB, shoulder];
  const hips: Bones = [hipA, hipB, hip];
  const elbow = demo.elbow ?? 1;
  let arm = bones(a.arm, b.arm, k, shoulders, ARM, elbow);
  const leg = bones(a.leg, b.leg, k, hips, LEG, -1);
  const arm2 = a.arm2 && b.arm2 && bones(a.arm2, b.arm2, k, shoulders, ARM, elbow);
  const leg2 = a.leg2 && b.leg2 && bones(a.leg2, b.leg2, k, hips, LEG, -1);
  const head: Point = [shoulder[0] + 19 * Math.sin(rad(lean * 0.9)), shoulder[1] - 19 * Math.cos(rad(lean * 0.9))];
  const bar: Point = [shoulder[0] - 3, shoulder[1] - 6];
  // Barra nas costas: o cotovelo aponta para baixo e a mão segura ao lado do ombro.
  if (demo.onBack) arm = [shoulder, [shoulder[0] - 7 - lean * 0.12, shoulder[1] + 19], [bar[0] + 7, bar[1] + 1]];
  const [, knee, foot] = leg;
  const hand = arm[2];
  const spots = { foot, knee, shoulder, hip };
  const sole = (p: Point, deg: number) => <path d="M0 0h13" transform={place(p, deg)} stroke={BODY} strokeWidth="8" />;

  return (
    <>
      <Scene paths={demo.scene} />
      {(leg2 || (arm2 && !demo.armOver)) && (
        <g opacity="0.5">
          {leg2 && <path d={line(...leg2)} stroke={BODY} strokeWidth="10" />}
          {leg2 && sole(leg2[2], mix(a.toe2 ?? 0, b.toe2 ?? 0, k))}
          {arm2 && !demo.armOver && <path d={line(...arm2)} stroke={BODY} strokeWidth="8" />}
          {arm2 && demo.held === 'halter' && !demo.scene && <DumbbellEnd at={arm2[2]} />}
          {arm2 && demo.held === 'corda-naval' && <path d={wave(arm2[2])} stroke={GEAR} strokeWidth="5" />}
        </g>
      )}
      {demo.pulley && <path d={line(demo.cableOnFoot ? foot : hand, demo.pulley)} stroke={GEAR} strokeWidth="2" />}
      {demo.pulley && <circle cx={demo.pulley[0]} cy={demo.pulley[1]} r="5" fill={HOLE} stroke={GEAR} strokeWidth="3" />}
      {demo.onBack && <Plate at={bar} />}
      <path d={line(shoulder, head)} stroke={BODY} strokeWidth="7" />
      <path d={line(...leg)} stroke={BODY} strokeWidth="10" />
      {sole(foot, mix(a.toe ?? 0, b.toe ?? 0, k))}
      <path d={line(hip, shoulder)} stroke={SHIRT} strokeWidth="17" />
      <ShirtDumbbell transform={`${place(mixP(hip, shoulder, 0.55), lean)} scale(1.25)`} />
      <Pad demo={demo} spots={spots} />
      <Head at={head} turn={lean} side look={lookOf(demo)} />
      {!demo.onBack && <SideHeld demo={demo} arm={arm} />}
      {demo.held === 'corda-naval' && <path d={wave(hand)} stroke={GEAR} strokeWidth="5" />}
      <path d={line(...arm)} stroke={HOLE} strokeWidth="12" />
      <path d={line(...arm)} stroke={BODY} strokeWidth="8" />
      {arm2 && demo.armOver && <path d={line(...arm2)} stroke={BODY} strokeWidth="8" />}
      {demo.held === 'pegador' && <circle cx={hand[0]} cy={hand[1]} r="3.5" fill={GEAR} />}
    </>
  );
}

function FrontDrawing({ demo, t }: { demo: FrontDemo; t: number }) {
  const [a, b, k] = between<FrontPose>(demo.poses, t);
  const hipY = mix(a.hip, b.hip, k);
  const shrug = mix(a.shrug ?? 0, b.shrug ?? 0, k);
  // Com o tronco inclinado para a câmera, ele aparece encurtado e a cabeça desce.
  const torso = demo.bent ? 14 : 36;
  const top = hipY - torso;
  const shoulderAt = (p: FrontPose): Point => [13, p.hip - torso - (p.shrug ?? 0)];
  const shoulder: Point = [13, top - shrug];
  const arm = bones(a.arm, b.arm, k, [shoulderAt(a), shoulderAt(b), shoulder], ARM, demo.elbow ?? -1);
  const leg = bones(a.leg, b.leg, k, [[7, a.hip], [7, b.hip], [7, hipY]], FRONT_LEG, -1);
  const together = a.together && b.together && mixP(a.together, b.together, k);
  const head: Point = [0, demo.bent ? top + 1 : top - 23];
  const hand = arm[2];
  const spots = { foot: leg[2], knee: leg[1], shoulder, hip: [0, hipY] as Point };
  const pulley = demo.pulley;
  const longBar = demo.held === 'barra-longa' ? 62 : 50;
  const halves = (draw: (s: number) => React.ReactNode) =>
    [-1, 1].map((s) => (
      <g key={s} transform={`scale(${s} 1)`}>
        {draw(s)}
      </g>
    ));
  const twist = together ? together[0] * 0.12 : 0;

  return (
    <>
      <Scene paths={demo.scene} />
      <g transform="translate(100 0)">
        {demo.lying && <rect x="-19" y="30" width="38" height="80" rx="8" fill={SOFT} />}
        {demo.held === 'corda' && (
          <path
            d={`M${-hand[0].toFixed(1)} ${hand[1].toFixed(1)}C${-hand[0] - 14} ${(66 - 112 * Math.cos(2 * Math.PI * t)).toFixed(1)} ${hand[0] + 14} ${(66 - 112 * Math.cos(2 * Math.PI * t)).toFixed(1)} ${hand[0].toFixed(1)} ${hand[1].toFixed(1)}`}
            stroke={GEAR}
            strokeWidth="3"
          />
        )}
        {pulley &&
          (together || pulley[0] === 0 ? (
            <path d={line(together ?? [0, hand[1]], pulley)} stroke={GEAR} strokeWidth="2" />
          ) : (
            halves(() => <path d={line(hand, pulley)} stroke={GEAR} strokeWidth="2" />)
          ))}
        {halves(() => (
          <>
            <path d={line(...leg)} stroke={BODY} strokeWidth="10" />
            {!demo.lying && <path d="M0 0l6 1.500" transform={place(leg[2])} stroke={BODY} strokeWidth="9" />}
          </>
        ))}
        <g transform={`translate(${twist.toFixed(1)} 0)`}>
          <path d={`M-7 ${(top + 1).toFixed(1)}H7L5 ${(hipY - 2).toFixed(1)}H-5Z`} fill={SHIRT} stroke={SHIRT} strokeWidth="14" />
          {!demo.bent && <ShirtDumbbell transform={`translate(0 ${(top + torso * 0.4).toFixed(1)}) scale(1.7)`} />}
          {!demo.bent && <path d={line(head, [0, top - 4])} stroke={BODY} strokeWidth="8" />}
          <Head at={head} look={lookOf(demo)} />
        </g>
        {together ? (
          <>
            <path d={line([-13 + twist, shoulder[1]], together)} stroke={HOLE} strokeWidth="12" />
            <path d={line([-13 + twist, shoulder[1]], together, [13 + twist, shoulder[1]])} stroke={BODY} strokeWidth="8" />
            <circle cx={together[0]} cy={together[1]} r="5" fill={GEAR} />
          </>
        ) : (
          halves(() => (
            <>
              <path d={line(...arm)} stroke={HOLE} strokeWidth="11" />
              <path d={line(...arm)} stroke={BODY} strokeWidth="8" />
              {demo.held === 'halter' && <DumbbellEnd at={hand} />}
              {demo.held === 'halter-lado' && <Dumbbell at={hand} turn={0} />}
              {demo.held === 'pegador' && <circle cx={hand[0]} cy={hand[1]} r="4.5" fill={GEAR} />}
            </>
          ))
        )}
        {halves(() => (
          <Pad demo={demo} spots={spots} />
        ))}
        {(demo.held === 'barra-frente' || demo.held === 'barra-longa') && (
          <path d={`M${-longBar} ${hand[1].toFixed(1)}H${longBar}`} stroke={GEAR} strokeWidth="4" />
        )}
        {demo.held === 'barra-longa' && (
          <path d={`M-56 ${(hand[1] - 13).toFixed(1)}v26M56 ${(hand[1] - 13).toFixed(1)}v26`} stroke={GEAR} strokeWidth="7" />
        )}
        {demo.held === 'halter-em-pe' && <Dumbbell at={[0, hand[1] + 9]} turn={90} />}
      </g>
    </>
  );
}

/** Um instante da demonstração: `t` vai de 0 (posição inicial) a 1 (fim do movimento). */
export function DemoFrame({ demo, t, className }: { demo: ExerciseDemo; t: number; className?: string }) {
  return (
    <svg
      viewBox={demo.tall ? '-15 -26 230 184' : '0 0 200 160'}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      {!(demo.view === 'front' && demo.lying) && <path d="M14 153H186" stroke={SOFT} strokeWidth="4" />}
      {demo.view === 'side' ? <SideDrawing demo={demo} t={t} /> : <FrontDrawing demo={demo} t={t} />}
    </svg>
  );
}

/** Demonstração em movimento. Com "reduzir movimento" ligado, mostra o começo e o fim lado a lado. */
export function ExerciseDemoPlayer({ demo }: { demo: ExerciseDemo }) {
  const [t, setT] = useState(0);
  const [still, setStill] = useState(false);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setStill(true);
      return;
    }
    const start = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      setT(phaseAt(demo, Math.max(0, now - start) / 1000));
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [demo]);

  if (still) {
    return (
      <div className="grid grid-cols-2 gap-2">
        <DemoFrame demo={demo} t={0} className="w-full" />
        <DemoFrame demo={demo} t={demo.mode === 'loop' ? 0.5 : 1} className="w-full" />
      </div>
    );
  }
  return <DemoFrame demo={demo} t={t} className="w-full" />;
}
