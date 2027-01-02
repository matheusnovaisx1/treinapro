// Imagem do rank e do resumo do mês para os Stories (1080x1920), desenhada em canvas no aparelho da pessoa.
// Só leva dados de quem compartilha. O que importa fica entre y=250 e y=1640, porque o
// Instagram cobre o topo e a base com os botões dele.
import type { MascotPose } from '@/components/ui/sport-mascots';
import { formatKg, monthName, type MonthRecap } from '@/lib/month-recap';
import { formatPoints, MEDALS, seasonLabel, type RankRow } from '@/lib/rank';
import type { MedalKind } from '@/lib/supabase/database.types';

export type EarnedMedal = { season: string; kind: string; place: number };

type Seal = { pose: MascotPose; label: string; season: string };

export type RankCard = {
  tone: 'laranja' | 'dourado';
  name: string;
  eyebrow: string; // título curto acima do nome
  detail: string; // embaixo do nome
  pose: MascotPose;
  hero: string; // a posição ou o nome da medalha
  caption: string; // embaixo do destaque
  stats: { value: string; label: string }[];
  manual: boolean; // tem treino digitado contando nos pontos
  seals: Seal[]; // até 2, ao lado do boneco
  loads?: { name: string; value: string }[]; // cargas que subiram no mês, até 3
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
    eyebrow: 'RANK ATUAL',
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
    seals: latest
      ? [
          {
            pose: MEDAL_POSE[latest.kind as MedalKind],
            label: MEDALS[latest.kind as MedalKind].label,
            season: seasonLabel(latest.season),
          },
        ]
      : [],
    cta: place === 1 ? 'Quem me tira daqui?' : place <= 10 ? 'Duvido você me passar!' : 'Vem treinar comigo!',
  };
}

/** Card de uma medalha já ganha. */
export function medalCard(name: string, medal: EarnedMedal & { kind: MedalKind }): RankCard {
  const info = MEDALS[medal.kind];
  return {
    tone: 'dourado',
    name,
    eyebrow: 'CONQUISTA',
    detail: `ganhou medalha em ${seasonLabel(medal.season)}`,
    pose: MEDAL_POSE[medal.kind],
    hero: info.label,
    caption: info.podium ? `${medal.place}º lugar` : medal.kind === 'indicacao' ? 'e ganhou companhia no treino' : 'medalha do mês no rank do DF',
    stats: [],
    manual: false,
    seals: [],
    cta: 'Bora buscar a sua?',
  };
}

/** Boneco de cada conquista do app, pelo começo do id. */
export const ACHIEVEMENT_POSE: Record<string, MascotPose> = { streak: 'corda', total: 'peso', record: 'campeao' };

export const recapPose = (kind: string): MascotPose =>
  isMedalKind(kind) ? MEDAL_POSE[kind] : (ACHIEVEMENT_POSE[kind] ?? 'campeao');

/** Card do resumo do mês. */
export function recapCard(name: string, recap: MonthRecap): RankCard {
  const month = monthName(recap.season);
  const n = recap.medals.length;
  const stats = [
    { count: recap.workouts, label: plural(recap.workouts, 'treino no app', 'treinos no app') },
    { count: n, label: plural(n, 'medalha', 'medalhas') },
    { count: recap.gains.length, label: plural(recap.gains.length, 'carga maior', 'cargas maiores') },
    { count: recap.bestRun > 1 ? recap.bestRun : 0, label: 'dias em sequência' },
  ];
  // Um selo por tipo: 3 e 7 dias de sequência no mesmo mês contam a mesma história.
  const seals = recap.medals.filter((m, i, all) => all.findIndex((o) => o.kind === m.kind) === i).slice(0, 2);

  return {
    tone: 'laranja',
    name: name.trim().split(/\s+/)[0] || 'Eu',
    eyebrow: 'RESUMO DO MÊS',
    detail: `resumo de ${seasonLabel(recap.season)}`,
    pose: recap.gains.length ? 'peso' : 'corrida',
    hero: String(recap.days),
    caption: `${plural(recap.days, 'dia', 'dias')} de treino em ${month}`,
    stats: stats.filter((s) => s.count > 0).slice(0, 3).map((s) => ({ value: formatPoints(s.count), label: s.label })),
    manual: recap.manual,
    seals: seals.map((m) => ({ pose: recapPose(m.kind), label: m.label, season: m.place ? `${m.place}º lugar` : month })),
    loads: recap.gains.slice(0, 3).map((g) => ({ name: g.name, value: `${formatKg(g.from)} → ${formatKg(g.to)} kg` })),
    cta: 'E o seu mês, como foi?',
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

  const [mascot, sealMascots] = await Promise.all([
    loadImage(card.pose),
    Promise.all(card.seals.map((s) => loadImage(s.pose))),
    // Sem a fonte, o card ainda sai com a do sistema.
    ...[700, 900].map((w) => document.fonts.load(font(w, 40), 'Aº').catch(() => null)),
  ]);

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas indisponível');
  const tone = TONES[card.tone];
  // Com a lista de cargas o pódio sobe e o boneco encolhe, para caber tudo.
  const loads = card.loads ?? [];
  const top = loads.length ? 800 : PODIUM_TOP;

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

  // Identificação do card
  ctx.fillStyle = tone.front;
  ctx.font = font(900, 32);
  ctx.fillText(card.eyebrow, MID, 290);
  text(card.name, 390, 900, 88, CREAM);
  text(card.detail, 448, 700, 38, MUTED);

  // Pódio, com o boneco em cima
  const size = loads.length ? 360 : 480;
  ctx.drawImage(mascot, MID - size / 2, top + 8 - size * (112 / 120), size, size);
  ctx.fillStyle = tone.front;
  box(ctx, PODIUM_X, top, PODIUM_W, H, 44);
  ctx.save();
  ctx.clip();
  ctx.fillStyle = tone.top;
  ctx.fillRect(PODIUM_X, top, PODIUM_W, 20);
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
    ctx.roundRect(812, top + 42, 160, 52, 26);
    ctx.stroke();
    text('manual', top + 78, 700, 32, INK, 130, 892);
  }

  if (card.loads || card.stats.length) {
    const small = loads.length > 0;
    text(card.hero, small ? 990 : 1230, 900, small ? 220 : 330, INK, card.manual ? 720 : PODIUM_W - 80);
    text(card.caption, small ? 1045 : 1295, 700, small ? 44 : 50, INK);
    const y = small ? 1080 : 1335;
    const gap = 20;
    const w = (PODIUM_W - 80 - gap * (card.stats.length - 1)) / card.stats.length;
    card.stats.forEach((s, i) => {
      const x = PODIUM_X + 40 + i * (w + gap);
      ctx.fillStyle = 'rgba(31,12,5,0.12)';
      box(ctx, x, y, w, 140, 28);
      text(s.value, y + 75, 900, 64, INK, w - 24, x + w / 2);
      text(s.label, y + 117, 700, 32, INK, w - 24, x + w / 2);
    });
    if (small) drawLoads(ctx, loads, font);
  } else {
    const lines = twoLines(card.hero);
    lines.forEach((line, i) => text(line, 1130 + i * 125 + (lines.length === 1 ? 60 : 0), 900, 124, INK));
    text(card.caption, 1370, 700, 50, INK);
  }

  text(card.cta, 1562, 900, 60, INK);
  text(host, 1618, 700, 36, INK);

  // Medalhas, como selos dos dois lados do boneco
  card.seals.forEach((seal, n) => {
    const x = n === 0 ? 890 : 190;
    const y = top - (loads.length ? 245 : 280);
    const r = loads.length ? 88 : 104;
    for (const [radius, color] of [[r, GOLD], [r - 14, '#33290c']] as const) {
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    }
    const m = r * 1.35;
    ctx.drawImage(sealMascots[n], x - m / 2, y - m / 2 - 2, m, m);
    const lines = twoLines(seal.label);
    lines.forEach((line, i) => text(line, y + r + 42 + i * 34, 900, 30, GOLD, 290, x));
    text(seal.season, y + r + 42 + lines.length * 34, 700, 26, MUTED, 290, x);
  });

  // Marca no rodapé direito, no mesmo padrão do story de treino concluído.
  const brandWidth = 294;
  const brandX = W - PODIUM_X - brandWidth;
  ctx.fillStyle = 'rgba(5,8,12,.68)';
  box(ctx, brandX, H - 158, brandWidth, 70, 22);
  ctx.fillStyle = tone.front;
  ctx.beginPath();
  ctx.arc(brandX + 34, H - 123, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'right';
  ctx.font = font(900, 31);
  ctx.fillText('TreinaPro', W - PODIUM_X - 24, H - 112);
  ctx.textAlign = 'center';

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob falhou'))), 'image/png')
  );
}

/** Quadro escuro com as cargas que subiram: nome à esquerda, antes e depois à direita. */
function drawLoads(
  ctx: CanvasRenderingContext2D,
  loads: { name: string; value: string }[],
  font: (weight: number, size: number) => string
) {
  const left = PODIUM_X + 76;
  const right = W - PODIUM_X - 76;
  const height = 74 + loads.length * 58;
  const y = 1240 + (248 - height) / 2;
  ctx.fillStyle = INK;
  box(ctx, PODIUM_X + 40, y, PODIUM_W - 80, height, 28);
  ctx.font = font(700, 30);
  ctx.fillStyle = MUTED;
  ctx.textAlign = 'left';
  ctx.fillText('Cargas que subiram', left, y + 46);
  loads.forEach((l, i) => {
    const line = y + 102 + i * 58;
    ctx.font = font(900, 42);
    ctx.fillStyle = GOLD;
    ctx.textAlign = 'right';
    ctx.fillText(l.value, right, line);
    const room = right - left - ctx.measureText(l.value).width - 30;
    ctx.font = font(700, 40);
    ctx.fillStyle = CREAM;
    ctx.textAlign = 'left';
    ctx.fillText(shortName(l.name, (name) => ctx.measureText(name).width <= room), left, line);
  });
  ctx.textAlign = 'center';
}

/** Nome que não cabe perde as últimas palavras: "Supino reto com barra" vira "Supino reto". */
export function shortName(name: string, fits: (name: string) => boolean): string {
  let short = name;
  while (!fits(short) && short.includes(' ')) {
    short = short.slice(0, short.lastIndexOf(' ')).replace(/( (com|de|do|da|dos|das|no|na|em|e|a|ao|à|para|-))+$/i, '');
  }
  while (!fits(short) && short.length > 2) short = `${short.replace(/…$/, '').slice(0, -1)}…`;
  return short;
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
