const SKIN = 'hsl(var(--accent))';
const INK = '#20140c';
const HAIR = '#8f3a10';

/** Cabelos dos bonecos. Cada um tem o seu, para mais gente se reconhecer no app. */
export const MASCOT_LOOKS = ['cacheado', 'curto', 'longo', 'faixa', 'rabo', 'simples', 'coque'] as const;
export type MascotLook = (typeof MASCOT_LOOKS)[number];

/** Cabelo atrás da cabeça. */
function HairBack({ look }: { look: MascotLook }) {
  if (look === 'cacheado')
    return <path d="M31 50a9 9 0 0 1-4-13a9 9 0 0 1 7-12a10 10 0 0 1 16-4a10 10 0 0 1 16 4a9 9 0 0 1 7 12a9 9 0 0 1-4 13Z" fill={HAIR} />;
  if (look === 'coque') return <circle cx="50" cy="22" r="8.5" fill={HAIR} />;
  if (look === 'longo') return <path d="M50 23C34 23 27 33 27 46V62Q27 68 33 68H67Q73 68 73 62V46C73 33 66 23 50 23Z" fill={HAIR} />;
  if (look === 'rabo') return <path d="M36 30C22 24 16 38 21 52C23 57 27 56 27 51C27 45 29 42 34 40Z" fill={HAIR} />;
  return null;
}

/** Cabelo ou faixa por cima da testa. */
function HairFront({ look }: { look: MascotLook }) {
  if (look === 'faixa') return <path d="M32.5 38.5Q50 34 67.5 38.5" stroke="hsl(var(--foreground))" strokeWidth="7" strokeLinecap="round" fill="none" />;
  if (look === 'curto') return <path d="M31 44C29 30 38 24 50 24S71 30 69 44C66 41 65 38 64 35C56 38 44 37 38 33C36 37 34 41 31 44Z" fill={HAIR} />;
  if (look === 'cacheado') return <path d="M31 43a6 6 0 0 1 6-8a7 7 0 0 1 13-1a7 7 0 0 1 13 1a6 6 0 0 1 6 8L66 30L50 25L34 30Z" fill={HAIR} />;
  if (look === 'coque' || look === 'rabo') return <path d="M31 44C29 31 38 25.5 50 25.5S71 31 69 44C65 36 58 33.5 50 33.5S35 36 31 44Z" fill={HAIR} />;
  if (look === 'longo') return <path d="M30 48C28 31 38 25 50 25S72 31 70 48C67 43 62 38 59 33C52 39 38 41 30 48Z" fill={HAIR} />;
  return null;
}

/** Cabeça do mascote. Centro em (50, 48). `side` vira o rosto para a direita. */
export function MascotShapes({ side = false, look }: { side?: boolean; look: MascotLook }) {
  return (
    <>
      <HairBack look={look} />
      <rect x="31" y="27" width="38" height="41" rx="18.5" fill={SKIN} />
      <g transform={side ? 'translate(5 0)' : undefined}>
        <ellipse cx="38.5" cy="55.5" rx="3.6" ry="2.5" fill="#ff5a6e" opacity="0.55" />
        {!side && <ellipse cx="61.5" cy="55.5" rx="3.6" ry="2.5" fill="#ff5a6e" opacity="0.55" />}
        <ellipse cx="43" cy="48" rx="2.9" ry="3.9" fill={INK} />
        <ellipse cx="57" cy="48" rx="2.9" ry="3.9" fill={INK} />
        <circle cx="44" cy="46.5" r="1.1" fill="#fff" />
        <circle cx="58" cy="46.5" r="1.1" fill="#fff" />
        <path d="M44 56Q50 62 56 56" stroke={INK} strokeWidth="2.8" strokeLinecap="round" fill="none" />
      </g>
      <HairFront look={look} />
    </>
  );
}

/** O halter da camisa, centrado na origem. */
export function ShirtDumbbell({ transform }: { transform?: string }) {
  return (
    <g transform={transform} stroke={SKIN} strokeLinecap="round" fill="none">
      <path d="M-3 0H3" strokeWidth="1.6" />
      <path d="M-3-2.5V2.5M3-2.5V2.5" strokeWidth="2" />
      <path d="M-5-1.2V1.2M5-1.2V1.2" strokeWidth="1.4" />
    </g>
  );
}

// Mascote do TreinaPro de busto: rosto simpático e o halter na camisa.
export function DumbbellMascot({ size = 96, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" fill="none" className={className} role="img" aria-label="Mascote TreinaPro">
      <circle cx="50" cy="50" r="48" fill="hsl(var(--accent) / 0.16)" />
      <path d="M50 64V74" stroke={SKIN} strokeWidth="13" strokeLinecap="round" />
      <path d="M19.3 86.9C21 76 30 71 40 71Q50 78 60 71C70 71 79 76 80.7 86.9A48 48 0 0 1 19.3 86.9Z" fill="hsl(var(--foreground))" />
      <ShirtDumbbell transform="translate(50 85) scale(2.1)" />
      <g transform="translate(50 42) scale(1.150) translate(-50 -48)">
        <MascotShapes look="faixa" />
      </g>
    </svg>
  );
}
