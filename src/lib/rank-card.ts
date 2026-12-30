// Imagem do rank para os Stories (1080x1920), desenhada em canvas no aparelho da pessoa.
// Só leva dados de quem compartilha. O que importa fica entre y=250 e y=1640, porque o
// Instagram cobre o topo e a base com os botões dele.
import type { MascotPose } from '@/components/ui/sport-mascots';
import { formatPoints, MEDALS, seasonLabel, type RankRow } from '@/lib/rank';
import type { MedalKind } from '@/lib/supabase/database.types';

export type EarnedMedal = { season: string; kind: string; place: number };

export type RankCard = {
  tone: 'laranja' | 'dourado';
  name: string;
  detail: string; // embaixo do nome
  pose: MascotPose;
  hero: string; // a posição ou o nome da medalha
  caption: string; // embaixo do destaque
  stats: { value: string; label: string }[];
  manual: boolean; // tem treino digitado contando nos pontos
  seal: { pose: MascotPose; label: string; season: string } | null;
  cta: string;
};

export const MEDAL_POSE: Record<MedalKind, MascotPose> = {
  geral: 'campeao',
  regiao: 'bandeira',
  aerobico: 'corrida',
  musculacao: 'peso',
  constancia: 'corda',
  regiao_campea: 'futebol',
  indicacao: 'dupla',
};

const isMedalKind = (kind: string): kind is MedalKind => kind in MEDALS;
const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

/** Card da posição no mês. `medals` vem da mais nova para a mais antiga. */
export function positionCard({
  name,
  region,
  season,
  mine,
  regionPlace,
  medals,
}: {
  name: string;
  region: string;
  season: string;
  mine: RankRow;
  regionPlace: number | null;
  medals: EarnedMedal[];
}): RankCard {
  // Fora dos 10 primeiros do DF, a posição na região rende um card mais animador.
  const byRegion = regionPlace !== null && mine.place > 10 && regionPlace <= 10;
  const place = byRegion ? regionPlace : mine.place;
  const latest = medals.find((m) => isMedalKind(m.kind));

  return {
    tone: 'laranja',
    name,
    detail: `${region} · ${seasonLabel(season)}`,
    pose: place <= 3 ? 'campeao' : byRegion ? 'bandeira' : 'corrida',
    hero: `${formatPoints(place)}º`,
    caption: byRegion ? `lugar em ${region}` : 'lugar no rank do DF',
    stats: [
      { value: formatPoints(mine.points), label: plural(mine.points, 'ponto', 'pontos') },
      { value: formatPoints(mine.active_days), label: plural(mine.active_days, 'dia', 'dias') },
      { value: formatPoints(mine.minutes), label: plural(mine.minutes, 'minuto', 'minutos') },
    ],
    manual: mine.manual,
    seal: latest
      ? {
          pose: MEDAL_POSE[latest.kind as MedalKind],
          label: MEDALS[latest.kind as MedalKind].label,
          season: seasonLabel(latest.season),
        }
      : null,
    cta: place === 1 ? 'Quem me tira daqui?' : place <= 10 ? 'Duvido você me passar!' : 'Vem treinar comigo!',
  };
}

/** Card de uma medalha já ganha. */
export function medalCard(name: string, medal: EarnedMedal & { kind: MedalKind }): RankCard {
  const info = MEDALS[medal.kind];
  return {
    tone: 'dourado',
    name,
    detail: `ganhou medalha em ${seasonLabel(medal.season)}`,
    pose: MEDAL_POSE[medal.kind],
    hero: info.label,
    caption: info.podium ? `${medal.place}º lugar` : medal.kind === 'indicacao' ? 'e ganhou companhia no treino' : 'medalha do mês no rank do DF',
    stats: [],
    manual: false,
    seal: null,
    cta: 'Bora buscar a sua?',
  };
}

const W = 1080;
const H = 1920;
const MID = W / 2;
const PODIUM_TOP = 920;
const PODIUM_X = 70;
const PODIUM_W = W - PODIUM_X * 2;

// Cores da marca no tema escuro (globals.css). Fixas: o card sai igual em qualquer tema.
const INK = '#1f0c05';
const BG = '#0d0e12';
const CREAM = '#f7f5f2';
const MUTED = '#b8aba0';
const GOLD = '#ffc800';
const TONES = {
  laranja: { front: '#f97415', base: '#d95f0a', top: '#ff9a4d', ray: 'rgba(249,116,21,0.17)' },
  dourado: { front: GOLD, base: '#e0a800', top: '#ffe27a', ray: 'rgba(255,200,0,0.15)' },
};

export async function drawRankCard(card: RankCard, host: string): Promise<Blob> {
  const root = getComputedStyle(document.documentElement);
  const display = root.getPropertyValue('--font-rubik').trim() || 'system-ui';
  const font = (weight: number, size: number) => `${weight} ${size}px ${display}, system-ui, sans-serif`;

  const [mascot, sealMascot] = await Promise.all([
    loadImage(card.pose),
    card.seal ? loadImage(card.seal.pose) : null,
    // Sem a fonte, o card ainda sai com a do sistema.
    ...[700, 900].map((w) => document.fonts.load(font(w, 40), 'Aº').catch(() => null)),
  ]) as [HTMLImageElement, HTMLImageElement | null];

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas indisponível');
  const tone = TONES[card.tone];

  /** Texto centralizado que diminui até caber na largura. */
  const text = (value: string, y: number, weight: number, size: number, color: string, maxWidth = PODIUM_W - 80, x = MID) => {
    let fitted = size;
    ctx.font = font(weight, fitted);
    while (fitted > 20 && ctx.measureText(value).width > maxWidth) ctx.font = font(weight, --fitted);
    ctx.fillStyle = color;
    ctx.fillText(value, x, y);
  };
  ctx.textAlign = 'center';

  // Fundo: raios saindo de trás do boneco
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = tone.ray;
  const cy = 700;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2 - Math.PI / 24;
    ctx.beginPath();
    ctx.moveTo(MID, cy);
    ctx.lineTo(MID + Math.cos(a) * 2200, cy + Math.sin(a) * 2200);
    ctx.lineTo(MID + Math.cos(a + Math.PI / 12) * 2200, cy + Math.sin(a + Math.PI / 12) * 2200);
    ctx.fill();
  }

  // Quem é
  ctx.font = font(900, 46);
  const brand = ['Treina', 'Pro'];
  const [w1, w2] = brand.map((b) => ctx.measureText(b).width);
  ctx.textAlign = 'left';
  ctx.fillStyle = CREAM;
  ctx.fillText(brand[0], MID - (w1 + w2) / 2, 290);
  ctx.fillStyle = TONES.laranja.front;
  ctx.fillText(brand[1], MID - (w1 + w2) / 2 + w1, 290);
  ctx.textAlign = 'center';
  text(card.name, 390, 900, 88, CREAM);
  text(card.detail, 448, 700, 38, MUTED);

  // Pódio, com o boneco em cima
  const size = 480;
  ctx.drawImage(mascot, MID - size / 2, PODIUM_TOP + 8 - size * (112 / 120), size, size);
  ctx.fillStyle = tone.front;
  box(ctx, PODIUM_X, PODIUM_TOP, PODIUM_W, H, 44);
  ctx.save();
  ctx.clip();
  ctx.fillStyle = tone.top;
  ctx.fillRect(PODIUM_X, PODIUM_TOP, PODIUM_W, 20);
  ctx.restore();
  // Degrau de baixo: sobra livre para a figurinha de link
  ctx.fillStyle = tone.base;
  ctx.fillRect(0, 1690, W, H - 1690);
  ctx.fillStyle = tone.top;
  ctx.fillRect(0, 1690, W, 14);

  if (card.manual) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(812, 962, 160, 52, 26);
    ctx.stroke();
    text('manual', 998, 700, 32, INK, 130, 892);
  }

  if (card.stats.length) {
    text(card.hero, 1230, 900, 330, INK, card.manual ? 720 : PODIUM_W - 80);
    text(card.caption, 1295, 700, 50, INK);
    const gap = 20;
    const w = (PODIUM_W - 80 - gap * (card.stats.length - 1)) / card.stats.length;
    card.stats.forEach((s, i) => {
      const x = PODIUM_X + 40 + i * (w + gap);
      ctx.fillStyle = 'rgba(31,12,5,0.12)';
      box(ctx, x, 1335, w, 140, 28);
      text(s.value, 1410, 900, 64, INK, w - 24, x + w / 2);
      text(s.label, 1452, 700, 32, INK, w - 24, x + w / 2);
    });
  } else {
    const lines = twoLines(card.hero);
    lines.forEach((line, i) => text(line, 1130 + i * 125 + (lines.length === 1 ? 60 : 0), 900, 124, INK));
    text(card.caption, 1370, 700, 50, INK);
  }

  text(card.cta, 1562, 900, 60, INK);
  text(host, 1618, 700, 36, INK);

  // A última medalha, como um selo ao lado do boneco
  if (card.seal && sealMascot) {
    const x = 890;
    const y = 640;
    const r = 104;
    for (const [radius, color] of [[r, GOLD], [r - 14, '#33290c']] as const) {
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    }
    ctx.drawImage(sealMascot, x - 70, y - 72, 140, 140);
    const lines = twoLines(card.seal.label);
    lines.forEach((line, i) => text(line, y + r + 42 + i * 34, 900, 30, GOLD, 290, x));
    text(card.seal.season, y + r + 42 + lines.length * 34, 700, 26, MUTED, 290, x);
  }

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob falhou'))), 'image/png')
  );
}

/** Quebra no espaço que deixa as duas linhas mais parecidas; texto curto fica em uma. */
export function twoLines(text: string): string[] {
  if (text.length <= 12) return [text];
  const cuts = [...text].flatMap((c, i) => (c === ' ' ? [i] : []));
  if (!cuts.length) return [text];
  const longest = (i: number) => Math.max(i, text.length - i - 1);
  const cut = cuts.reduce((best, i) => (longest(i) < longest(best) ? i : best));
  return [text.slice(0, cut), text.slice(cut + 1)];
}

function box(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

// Os PNGs de public/rank-card são o StillMascot de sport-mascots.tsx em 720x720, tema escuro e
// fundo transparente. Se o desenho mudar lá, exporte de novo.
function loadImage(pose: MascotPose): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`boneco ${pose} não carregou`));
    img.src = `/rank-card/${pose}.png`;
  });
}
