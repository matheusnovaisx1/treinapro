import type { CSSProperties, ReactNode } from 'react';
import { MascotShapes, ShirtDumbbell, type MascotLook } from '@/components/ui/mascot';
import { cn } from '@/lib/utils';
import './sport-mascots.css';

// O mascote do TreinaPro (halter na camisa, cada boneco com um cabelo) praticando esportes.
// Tudo é SVG com animação em CSS: funciona antes de o JavaScript carregar.

function Head({ x, y, side, look }: { x: number; y: number; side?: boolean; look: MascotLook }) {
  return (
    <g transform={`translate(${x} ${y}) scale(0.68) translate(-50 -50)`}>
      <MascotShapes side={side} look={look} />
    </g>
  );
}

/** Braço ou perna em duas partes. `far` é o membro do outro lado do corpo, mais apagado. */
function Limb({
  x,
  y,
  upper = 15,
  lower = 14,
  upperClass,
  lowerClass,
  lowerTurn = 0,
  foot = false,
  far = false,
  width = 7,
  children,
}: {
  x: number;
  y: number;
  upper?: number;
  lower?: number;
  upperClass?: string;
  lowerClass?: string;
  lowerTurn?: number;
  foot?: boolean;
  far?: boolean;
  width?: number;
  children?: ReactNode;
}) {
  const half = far && 'tp-half';
  return (
    <g transform={`translate(${x} ${y})`} strokeWidth={width} strokeLinecap="round" opacity={far ? 0.55 : undefined} className="stroke-accent">
      <g className={cn(upperClass && 'tp-move', upperClass, half)}>
        <path d={`M0 0V${upper}`} />
        <g transform={`translate(0 ${upper}) rotate(${lowerTurn})`}>
          <g className={cn(lowerClass && 'tp-move', lowerClass, half)}>
            <path d={foot ? `M0 0V${lower}h5` : `M0 0V${lower}`} strokeLinejoin="round" />
            <g transform={`translate(0 ${lower})`}>{children}</g>
          </g>
        </g>
      </g>
    </g>
  );
}

/** Camisa com o halter no peito, do pescoço (x1, y1) ao quadril (x2, y2). */
function Torso({ x1, y1, x2, y2 }: { x1: number; y1: number; x2: number; y2: number }) {
  const turn = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI - 90;
  return (
    <>
      <path d={`M${x1} ${y1}L${x2} ${y2}`} className="stroke-foreground" strokeWidth="14" strokeLinecap="round" />
      <ShirtDumbbell transform={`translate(${(x1 + x2) / 2} ${(y1 + y2) / 2}) rotate(${turn.toFixed(1)})`} />
    </>
  );
}
const Ground = () => <path d="M22 112H98" className="stroke-foreground/20" strokeWidth="4" strokeLinecap="round" />;

function Running() {
  return (
    <>
      <path d="M-10 112H160" strokeDasharray="18 12" className="tp-move tp-run-ground stroke-foreground/25" strokeWidth="4" strokeLinecap="round" />
      <g className="tp-move tp-run-body">
        <Limb x={61} y={53} upper={11} lower={11} upperClass="tp-run-arm" lowerTurn={-85} far width={6} />
        <Limb x={56} y={76} upperClass="tp-run-thigh" lowerClass="tp-run-shin" foot far />
        <Torso x1={62} y1={54} x2={57} y2={74} />
        <Limb x={56} y={76} upperClass="tp-run-thigh" lowerClass="tp-run-shin" foot />
        <Head x={66} y={37} side look="cacheado" />
        <Limb x={61} y={53} upper={11} lower={11} upperClass="tp-run-arm" lowerTurn={-85} width={6} />
      </g>
    </>
  );
}

function Wheel({ x }: { x: number }) {
  return (
    <g transform={`translate(${x} 96)`} className="stroke-foreground/60" strokeWidth="3">
      <circle r="15" />
      <path d="M-14 0H14M0-14V14" className="tp-move tp-wheel" strokeWidth="1.5" />
    </g>
  );
}

function Cycling() {
  return (
    <>
      <Limb x={48} y={62} upper={19} lower={19} upperClass="tp-pedal-thigh" lowerClass="tp-pedal-shin" far width={6} />
      <Wheel x={28} />
      <Wheel x={94} />
      <path d="M28 96L48 70L58 92ZM58 92L84 72L48 74M94 96L82 62H90M42 67H53" className="stroke-foreground/80" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      <Torso x1={49} y1={60} x2={62} y2={48} />
      <path d="M63 50L72 62L85 62" className="stroke-accent" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      <Head x={70} y={32} side look="curto" />
      <Limb x={48} y={62} upper={19} lower={19} upperClass="tp-pedal-thigh" lowerClass="tp-pedal-shin" width={7} />
    </>
  );
}

function Tennis() {
  return (
    <>
      <Ground />
      <path d="M46 78L38 94L36 108H42M54 78L62 92L64 108H70" className="stroke-accent" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      <g transform="translate(50 78)">
        <g className="tp-move tp-tennis-body">
          <g transform="translate(-50 -78)">
            <path d="M48 56L36 64L42 73" className="stroke-accent" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
            <Torso x1={50} y1={56} x2={50} y2={76} />
            <Head x={50} y={39} side look="rabo" />
            <Limb x={52} y={56} upper={11} lower={9} upperClass="tp-tennis-arm" width={6}>
              <path d="M0 0V9" className="stroke-foreground/80" strokeWidth="3.5" />
              <ellipse cy="18" rx="7.5" ry="9.5" className="fill-foreground/15 stroke-foreground/80" strokeWidth="2.5" />
            </Limb>
          </g>
        </g>
      </g>
      <circle r="4.5" className="tp-move tp-tennis-ball fill-gold" />
    </>
  );
}

function Swimming() {
  const wave = 'q6-7 12 0t12 0';
  return (
    <>
      <g className="tp-move tp-swim-body">
        <Limb x={74} y={74} upper={15} lower={13} upperClass="tp-swim-arm" far width={6} />
        <g transform="translate(40 80) rotate(84)">
          <Limb x={0} y={0} upper={14} lower={12} upperClass="tp-swim-leg" far width={6} />
          <Limb x={0} y={0} upper={14} lower={12} upperClass="tp-swim-leg" width={6} />
        </g>
        <Torso x1={42} y1={79} x2={72} y2={74} />
        <Limb x={72} y={73} upper={15} lower={13} upperClass="tp-swim-arm" width={6} />
        <Head x={88} y={60} side look="simples" />
      </g>
      <g className="tp-move tp-swim-water">
        <path d={`M0 84${wave.repeat(7)}V112H0Z`} className="fill-background" />
        <path d={`M0 84${wave.repeat(7)}V112H0Z`} className="fill-foreground/15" />
        <path d={`M0 84${wave.repeat(7)}M-12 98${wave.repeat(7)}`} className="stroke-foreground/50" strokeWidth="3" />
      </g>
    </>
  );
}

function JumpRope() {
  return (
    <>
      <Ground />
      <g transform="translate(0 62)">
        <path d="M33 0C22 66 98 66 87 0" className="tp-move tp-rope stroke-foreground/80" strokeWidth="3" strokeLinecap="round" />
      </g>
      <g className="tp-move tp-rope-jump">
        <path d="M54 80L52 94V105H47M66 80L68 94V105H73" className="stroke-accent" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
        <Torso x1={60} y1={58} x2={60} y2={77} />
        <path d="M56 58L44 68L34 64M64 58L76 68L86 64" className="stroke-accent" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
        <Head x={60} y={41} look="longo" />
      </g>
    </>
  );
}

function Football() {
  return (
    <>
      <Ground />
      <path d="M40 79L38 94V108H44" className="stroke-accent" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M40 58L26 64L20 56M48 58L60 67L68 61" className="stroke-accent" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      <Torso x1={44} y1={58} x2={44} y2={77} />
      <Head x={45} y={41} side look="faixa" />
      <Limb x={48} y={79} upper={15} lower={14} upperClass="tp-kick-thigh" lowerClass="tp-kick-shin" foot />
      <g transform="translate(83 84)">
        <g className="tp-move tp-kick-ball">
          <circle r="8" fill="#fff" stroke="#20140c" strokeWidth="1.5" />
          <path d="M0-3.500L3.3-1.100L2.1 2.800H-2.100L-3.3-1.100Z" fill="#20140c" />
          <path d="M0-3.500V-8M3.3-1.100L7.6-2.500M2.1 2.800L4.7 6.500M-2.1 2.800L-4.7 6.500M-3.3-1.100L-7.6-2.5" stroke="#20140c" strokeWidth="1.3" />
        </g>
      </g>
    </>
  );
}

function Lifting() {
  const arm = <Limb x={52} y={62} upper={21} lower={25} upperClass="tp-lift-upper" lowerClass="tp-lift-fore" width={6} />;
  return (
    <>
      <Ground />
      <path d="M54 82L46 94L48 108H42M66 82L74 94L72 108H78" className="stroke-accent" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      <Torso x1={60} y1={60} x2={60} y2={79} />
      {arm}
      <g transform="translate(120 0) scale(-1 1)">{arm}</g>
      <g className="tp-move tp-lift-bar">
        <path d="M14 0H106" className="stroke-foreground/80" strokeWidth="4" strokeLinecap="round" />
        <path d="M22-10V10M98-10V10" className="stroke-foreground" strokeWidth="7" strokeLinecap="round" />
        <path d="M14-6V6M106-6V6" className="stroke-foreground/70" strokeWidth="5" strokeLinecap="round" />
      </g>
      <Head x={60} y={43} look="coque" />
    </>
  );
}

function Champion() {
  return (
    <>
      <Ground />
      <path d="M54 80L50 94V108H44M66 80L70 94V108H76" className="stroke-accent" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      <Torso x1={60} y1={62} x2={60} y2={78} />
      <path d="M48 5H72V11C72 19 67 23 60 23S48 19 48 11Z" className="fill-gold" />
      <path d="M48 8H42C42 15 45 17 50 17M72 8H78C78 15 75 17 70 17M60 22V28M53 30H67" className="stroke-gold" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M56 62L30 50L36 30L52 30M64 62L90 50L84 30L68 30" className="stroke-accent" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      <Head x={60} y={47} look="curto" />
    </>
  );
}

function FlagBearer() {
  return (
    <>
      <Ground />
      <path d="M92 110V12" className="stroke-foreground/80" strokeWidth="4" strokeLinecap="round" />
      <path d="M92 13C82 7 74 19 62 13V31C74 37 82 25 92 31Z" className="fill-gold" />
      <path d="M44 82L40 95V108H34M54 82L60 95V108H66" className="stroke-accent" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      <Torso x1={49} y1={64} x2={49} y2={80} />
      <path d="M46 64L32 72L42 80M53 64L72 76L91 68" className="stroke-accent" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      <Head x={48} y={49} look="cacheado" />
    </>
  );
}

/** Dois amigos batendo a mão no alto. */
function Duo() {
  return (
    <>
      <Ground />
      <path d="M60 6V15M46 10L51 18M74 10L69 18" className="stroke-gold" strokeWidth="4" strokeLinecap="round" />
      <path d="M31 82L27 95V108H21M41 82L45 95V108H51M79 82L75 95V108H69M89 82L93 95V108H99" className="stroke-accent" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      <Torso x1={36} y1={65} x2={36} y2={80} />
      <Torso x1={84} y1={65} x2={84} y2={80} />
      <path d="M32 66L18 76L24 86M88 66L102 76L96 86M41 65L56 54L59 28M79 65L64 54L61 28" className="stroke-accent" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      <Head x={33} y={47} look="rabo" />
      <Head x={87} y={47} look="curto" />
    </>
  );
}

// Bonecos parados para as medalhas. `at` é o instante da animação que vira a pose.
const POSES = {
  campeao: { Drawing: Champion, at: 0 },
  bandeira: { Drawing: FlagBearer, at: 0 },
  peso: { Drawing: Lifting, at: 0.75 },
  corrida: { Drawing: Running, at: 0 },
  corda: { Drawing: JumpRope, at: 0 },
  futebol: { Drawing: Football, at: 0 },
  dupla: { Drawing: Duo, at: 0 },
};

export type MascotPose = keyof typeof POSES;

export function StillMascot({ pose, className }: { pose: MascotPose; className?: string }) {
  const { Drawing, at } = POSES[pose];
  return (
    <svg
      viewBox="0 0 120 120"
      fill="none"
      aria-hidden
      className={cn('tp-still', className)}
      style={{ '--tp-at': `${-at}s` } as CSSProperties}
    >
      <Drawing />
    </svg>
  );
}

export const SPORTS = [
  { id: 'peso', caption: 'Levantando seus dados…', Drawing: Lifting },
  { id: 'corrida', caption: 'Correndo até lá…', Drawing: Running },
  { id: 'bicicleta', caption: 'Pedalando até lá…', Drawing: Cycling },
  { id: 'tenis', caption: 'Preparando o saque…', Drawing: Tennis },
  { id: 'corda', caption: 'Só mais um pulo…', Drawing: JumpRope },
  { id: 'natacao', caption: 'Última braçada…', Drawing: Swimming },
  { id: 'futebol', caption: 'Dominando a bola…', Drawing: Football },
];

/** Um esporte só, em movimento. */
export function MovingMascot({ sport, className }: { sport: string; className?: string }) {
  const Drawing = SPORTS.find((s) => s.id === sport)!.Drawing;
  return (
    <svg viewBox="0 0 120 120" fill="none" aria-hidden className={className}>
      <Drawing />
    </svg>
  );
}

export function SportMascot({ index }: { index: number }) {
  const { Drawing, caption, id } = SPORTS[index % SPORTS.length];
  return (
    <div className="tp-sport col-start-1 row-start-1 flex flex-col items-center gap-3" data-sport={id}>
      <svg width="148" height="148" viewBox="0 0 120 120" fill="none" className="rounded-3xl">
        <Drawing />
      </svg>
      <p className="text-sm font-semibold text-muted-foreground">{caption}</p>
    </div>
  );
}
