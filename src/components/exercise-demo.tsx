'use client';

import { useEffect, useRef, useState } from 'react';
import { MascotShapes } from '@/components/ui/mascot';
import type { ExerciseDemo, FrontPose, Point, SidePose } from '@/lib/exercise-demos';

const THIGH = 34;
const SHIN = 34;
const TORSO = 40;
const UPPER = 22;
const FORE = 22;

const rad = (deg: number) => (deg * Math.PI) / 180;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mixP = (a: Point, b: Point, t: number): Point => [mix(a[0], b[0], t), mix(a[1], b[1], t)];

/** Articulação do meio entre `a` e `b`; `side` diz para que lado ela dobra. */
function joint(a: Point, b: Point, l1: number, l2: number, side: 1 | -1): Point {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const full = Math.hypot(dx, dy) || 0.001;
  const d = Math.min(full, l1 + l2 - 0.01);
  const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const off = Math.sqrt(Math.max(0, l1 * l1 - along * along)) * side;
  const [ux, uy] = [dx / full, dy / full];
  return [a[0] + ux * along - uy * off, a[1] + uy * along + ux * off];
}

const shoulderOf = (hip: Point, lean: number): Point => [hip[0] + TORSO * Math.sin(rad(lean)), hip[1] - TORSO * Math.cos(rad(lean))];

function resolve(p: SidePose, elbowSide: 1 | -1) {
  const shoulder = shoulderOf(p.hip, p.lean);
  const hand: Point = [
    p.hand[0],
    p.hand[1] ?? shoulder[1] + Math.sqrt(Math.max(0, (UPPER + FORE - 0.02) ** 2 - (p.hand[0] - shoulder[0]) ** 2)),
  ];
  return { shoulder, hand, elbow: p.elbow ?? joint(shoulder, hand, UPPER, FORE, elbowSide) };
}

/** Pose no instante `t` (0 a 1) entre a primeira e a última. */
function between<T>(poses: T[], t: number): [T, T, number] {
  const at = Math.min(t, 0.9999) * (poses.length - 1);
  const i = Math.floor(at);
  return [poses[i], poses[i + 1], at - i];
}

const line = (...pts: Point[]) => 'M' + pts.map((p) => p.map((n) => n.toFixed(1)).join(' ')).join('L');
const BODY = 'hsl(var(--accent))';
const SHIRT = 'hsl(var(--foreground))';
const GEAR = 'hsl(var(--foreground) / 0.75)';
const SOFT = 'hsl(var(--foreground) / 0.25)';

function Head({ at, turn = 0 }: { at: Point; turn?: number }) {
  return (
    <g transform={`translate(${at[0].toFixed(1)} ${at[1].toFixed(1)}) rotate(${turn.toFixed(1)}) scale(0.5) translate(-50 -50)`}>
      <MascotShapes />
    </g>
  );
}

/** Anilha vista de lado, com a barra no centro. */
const Plate = ({ at }: { at: Point }) => (
  <g transform={`translate(${at[0].toFixed(1)} ${at[1].toFixed(1)})`}>
    <circle r="16" fill="hsl(var(--foreground) / 0.12)" stroke={GEAR} strokeWidth="3" />
    <circle r="3.5" fill={GEAR} />
  </g>
);

function SideDrawing({ demo, t }: { demo: Extract<ExerciseDemo, { view: 'side' }>; t: number }) {
  const [a, b, k] = between(demo.poses, t);
  const side = demo.elbowSide ?? 1;
  const ra = resolve(a, side);
  const rb = resolve(b, side);
  const hip = mixP(a.hip, b.hip, k);
  const lean = mix(a.lean, b.lean, k);
  const foot = mixP(a.foot, b.foot, k);
  const shoulder = shoulderOf(hip, lean);
  const fixed = a.hand[1] !== null && b.hand[1] !== null;
  const now = resolve({ hip, lean, foot, hand: [mix(a.hand[0], b.hand[0], k), fixed ? mix(ra.hand[1], rb.hand[1], k) : null] }, side);
  const elbow = a.elbow || b.elbow ? mixP(ra.elbow, rb.elbow, k) : now.elbow;
  const hand = now.hand;
  const knee = joint(hip, foot, THIGH, SHIN, -1);
  const has = (g: string) => (demo.gear as string[]).includes(g);
  const head: Point = [shoulder[0] + 19 * Math.sin(rad(lean * 0.85)), shoulder[1] - 19 * Math.cos(rad(lean * 0.85))];
  const toe = mix(a.toe ?? 0, b.toe ?? 0, k);
  const onBack = has('barra-costas');
  const bar: Point = onBack ? [shoulder[0] - 3, shoulder[1] - 6] : hand;
  // Com a barra nas costas, o cotovelo aponta para baixo e a mão segura ao lado do ombro.
  const arm = onBack
    ? line(shoulder, [shoulder[0] - 7 - lean * 0.12, shoulder[1] + 19], [bar[0] + 7, bar[1] + 1])
    : line(shoulder, elbow, hand);
  return (
    <>
      {has('banco') && <path d="M44 117H122M56 119V149M110 119V149" stroke={SOFT} strokeWidth="7" strokeLinecap="round" />}
      {has('banco-remada') && <path d="M36 124H88M48 126V149M78 126V149M122 108V149" stroke={SOFT} strokeWidth="6" strokeLinecap="round" />}
      {has('cabo-baixo') && (
        <>
          <path d="M150 20H182V149H150Z" stroke={SOFT} strokeWidth="5" strokeLinejoin="round" />
          <path d={`M158 ${(118 - t * 34).toFixed(1)}h16v28h-16z`} fill={GEAR} />
          <circle cx="150" cy="98" r="5" stroke={GEAR} strokeWidth="3" />
          <path d={line(hand, [146, 98])} stroke={GEAR} strokeWidth="2" />
        </>
      )}
      {has('barra-costas') && <Plate at={bar} />}
      <path d={line(shoulder, head)} stroke={BODY} strokeWidth="7" />
      <path d={line(hip, knee, foot)} stroke={BODY} strokeWidth="10" />
      <path d={line(hip, shoulder)} stroke={SHIRT} strokeWidth="17" />
      <path d="M0 0h13" transform={`translate(${foot[0]} ${foot[1]}) rotate(${toe})`} stroke={BODY} strokeWidth="8" />
      <Head at={head} turn={lean} />
      {has('barra') && <Plate at={bar} />}
      <path d={arm} stroke="hsl(var(--background))" strokeWidth="12" />
      <path d={arm} stroke={BODY} strokeWidth="8" />
      {has('cabo-baixo') && <path d={line([hand[0], hand[1] - 6], [hand[0], hand[1] + 6])} stroke={GEAR} strokeWidth="4" />}
    </>
  );
}

function FrontDrawing({ demo, t }: { demo: Extract<ExerciseDemo, { view: 'front' }>; t: number }) {
  const [a, b, k] = between<FrontPose>(demo.poses, t);
  const arm = mix(a.arm, b.arm, k);
  const fore = arm + mix(a.forearm, b.forearm, k) * (arm > 45 ? -1 : 1) * Math.abs(1 - arm / 45);
  const half = [-1, 1].map((s) => {
    const sh: Point = [100 + s * 13, 46];
    const el: Point = [sh[0] + s * UPPER * Math.sin(rad(arm)), sh[1] + UPPER * Math.cos(rad(arm))];
    const ha: Point = [el[0] + s * FORE * Math.sin(rad(fore)), el[1] + FORE * Math.cos(rad(fore))];
    return (
      <g key={s}>
        <path d={line([100 + s * 7, 82], [100 + s * 11, 114], [100 + s * 12, 146], [100 + s * 18, 147])} stroke={BODY} strokeWidth="10" />
        <path d={line(sh, el, ha)} stroke={BODY} strokeWidth="8" />
        <g transform={`translate(${ha[0].toFixed(1)} ${ha[1].toFixed(1)})`}>
          <circle r="7.5" fill="hsl(var(--background))" stroke={GEAR} strokeWidth="4" />
        </g>
      </g>
    );
  });
  return (
    <>
      <path d="M93 47H107L105 80H95Z" fill={SHIRT} stroke={SHIRT} strokeWidth="14" />
      <path d="M100 26V42" stroke={BODY} strokeWidth="8" />
      {half}
      <Head at={[100, 23]} />
    </>
  );
}

/** Um instante da demonstração: `t` vai de 0 (posição inicial) a 1 (fim do movimento). */
export function DemoFrame({ demo, t, className }: { demo: ExerciseDemo; t: number; className?: string }) {
  return (
    <svg viewBox="0 0 200 160" fill="none" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M14 153H186" stroke={SOFT} strokeWidth="4" />
      {demo.view === 'side' ? <SideDrawing demo={demo} t={t} /> : <FrontDrawing demo={demo} t={t} />}
    </svg>
  );
}

/** Vai e volta com uma pausa curta em cada ponta; a volta é mais lenta. */
export function phaseAt(seconds: number, total: number) {
  const p = (seconds % total) / total;
  const ease = (x: number) => (1 - Math.cos(Math.PI * x)) / 2;
  if (p < 0.08) return 0;
  if (p < 0.46) return ease((p - 0.08) / 0.38);
  if (p < 0.56) return 1;
  return 1 - ease((p - 0.56) / 0.44);
}

export function ExerciseDemoPlayer({ demo, className }: { demo: ExerciseDemo; className?: string }) {
  const [t, setT] = useState(0);
  const raf = useRef(0);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const start = performance.now();
    const tick = (now: number) => {
      setT(phaseAt((now - start) / 1000, demo.seconds));
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [demo]);
  return <DemoFrame demo={demo} t={t} className={className} />;
}
