// Gera um story de treino para Instagram e outros apps, no próprio aparelho.
import { formatDurationLabel } from './workout-format';

export type WorkoutStoryTheme = 'treinapro' | 'energia' | 'oceano';

export type WorkoutImageData = {
  dayLabel: string;
  exerciseCount: number;
  exerciseNames?: string[];
  pse: number | null;
  streak?: number;
  brandName?: string | null;
  durationSeconds?: number;
  records?: { name: string; weight: number }[];
  photo?: Blob | null;
  photoZoom?: number;
  theme?: WorkoutStoryTheme;
};

const STORY_PHOTO_MAX_BYTES = 20 * 1024 * 1024;

/** O que impede o uso do arquivo no story, ou null se ele serve. */
export function storyPhotoProblem(file: { type: string; size: number }): string | null {
  if (!file.type.startsWith('image/')) return 'Escolha uma foto para o story.';
  if (file.size > STORY_PHOTO_MAX_BYTES) return 'A foto precisa ter até 20 MB.';
  return null;
}

const W = 1080;
const H = 1920;
const PAD = 82;
const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

const themes: Record<WorkoutStoryTheme, { accent: string; background: string; glow: string }> = {
  treinapro: { accent: '#fb8b3c', background: '#11151e', glow: 'rgba(251,139,60,.34)' },
  energia: { accent: '#b5f35b', background: '#111a13', glow: 'rgba(181,243,91,.32)' },
  oceano: { accent: '#55d9ee', background: '#101923', glow: 'rgba(85,217,238,.32)' },
};

export async function buildWorkoutImageBlob(d: WorkoutImageData): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas indisponível');
  const palette = themes[d.theme ?? 'treinapro'];

  if (d.photo) {
    const image = await loadImage(d.photo);
    const fit = Math.max(W / image.naturalWidth, H / image.naturalHeight);
    const scale = fit * Math.max(1, Math.min(1.8, d.photoZoom ?? 1));
    const width = image.naturalWidth * scale;
    const height = image.naturalHeight * scale;
    ctx.drawImage(image, (W - width) / 2, (H - height) / 2, width, height);
  } else {
    ctx.fillStyle = palette.background;
    ctx.fillRect(0, 0, W, H);
    const glow = ctx.createRadialGradient(W * 0.18, H * 0.1, 20, W * 0.18, H * 0.1, W * 0.95);
    glow.addColorStop(0, palette.glow);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(255,255,255,.08)';
    ctx.lineWidth = 2;
    for (let y = 520; y < 1700; y += 180) {
      ctx.beginPath();
      ctx.moveTo(PAD, y);
      ctx.lineTo(W - PAD, y);
      ctx.stroke();
    }
  }

  const shade = ctx.createLinearGradient(0, 0, 0, H);
  shade.addColorStop(0, 'rgba(5,8,12,.52)');
  shade.addColorStop(0.46, 'rgba(5,8,12,.34)');
  shade.addColorStop(1, 'rgba(5,8,12,.78)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, W, H);

  // Cabeçalho do story.
  roundRect(ctx, PAD, 248, 15, 54, 8);
  ctx.fillStyle = palette.accent;
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `700 32px ${SANS}`;
  ctx.fillText('TREINO CONCLUÍDO', PAD + 34, 286);

  // Nome do treino, com quebra segura em até duas linhas.
  const title = d.dayLabel || 'Meu treino';
  const titleSize = title.length > 26 ? 72 : 88;
  ctx.font = `800 ${titleSize}px ${SANS}`;
  const titleLines = wrapText(ctx, title, W - PAD * 2).slice(0, 2);
  let titleY = 430;
  for (const line of titleLines) {
    ctx.fillText(line, PAD, titleY);
    titleY += titleSize + 12;
  }

  // Métricas automáticas registradas na sessão.
  const stats = [
    { label: 'TEMPO DE TREINO', value: d.durationSeconds ? formatDurationLabel(d.durationSeconds) : '—' },
    { label: 'EXERCÍCIOS FEITOS', value: String(d.exerciseCount) },
    { label: 'ESFORÇO PERCEBIDO', value: d.pse === null ? '–' : `${d.pse}/10` },
  ];
  if (d.streak && d.streak > 1) stats.push({ label: 'DIAS EM SEQUÊNCIA', value: `${d.streak}` });

  const cols = 2;
  const gap = 22;
  const cardW = (W - PAD * 2 - gap) / cols;
  const cardH = 178;
  const startY = Math.max(700, titleY + 52);
  stats.forEach((stat, index) => {
    const col = index % cols;
    const row = Math.floor(index / cols);
    const x = PAD + col * (cardW + gap);
    const y = startY + row * (cardH + gap);
    roundRect(ctx, x, y, cardW, cardH, 26);
    ctx.fillStyle = 'rgba(9,12,18,.58)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.18)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = palette.accent;
    ctx.font = `700 25px ${SANS}`;
    ctx.textAlign = 'left';
    ctx.fillText(stat.label, x + 28, y + 48);

    let valueSize = 68;
    ctx.font = `800 ${valueSize}px ${SANS}`;
    while (ctx.measureText(stat.value).width > cardW - 56 && valueSize > 42) {
      ctx.font = `800 ${--valueSize}px ${SANS}`;
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillText(stat.value, x + 28, y + 132);
  });

  // Exercícios que foram marcados como feitos.
  const listY = startY + Math.ceil(stats.length / cols) * (cardH + gap) + 24;
  const names = d.exerciseNames ?? [];
  if (names.length) {
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 28px ${SANS}`;
    ctx.fillText('EXERCÍCIOS MARCADOS', PAD, listY + 18);
    ctx.fillStyle = 'rgba(255,255,255,.9)';
    ctx.font = `500 30px ${SANS}`;
    names.slice(0, 4).forEach((name, index) => {
      const label = truncate(ctx, name, W - PAD * 2 - 36);
      ctx.fillStyle = palette.accent;
      ctx.beginPath();
      ctx.arc(PAD + 6, listY + 74 + index * 58, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.94)';
      ctx.fillText(label, PAD + 26, listY + 84 + index * 58);
    });
    if (names.length > 4) {
      ctx.fillStyle = 'rgba(255,255,255,.68)';
      ctx.fillText(`+${names.length - 4} outros`, PAD + 26, listY + 84 + 4 * 58);
    }
  }

  if (d.records?.length) {
    const recordText = d.records.length === 1
      ? `Novo recorde: ${d.records[0].name} ${d.records[0].weight} kg`
      : `${d.records.length} novos recordes pessoais`;
    const y = H - 300;
    roundRect(ctx, PAD, y - 50, W - PAD * 2, 74, 22);
    ctx.fillStyle = 'rgba(255,196,0,.92)';
    ctx.fill();
    ctx.fillStyle = '#1a1407';
    ctx.font = `700 28px ${SANS}`;
    ctx.fillText(truncate(ctx, recordText, W - PAD * 2 - 48), PAD + 24, y - 2);
  }

  // A marca fica sempre no rodapé direito, com contraste sobre qualquer foto/tema.
  const brandWidth = 294;
  roundRect(ctx, W - PAD - brandWidth, H - 158, brandWidth, 70, 22);
  ctx.fillStyle = 'rgba(5,8,12,.68)';
  ctx.fill();
  ctx.fillStyle = palette.accent;
  ctx.beginPath();
  ctx.arc(W - PAD - brandWidth + 34, H - 123, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'right';
  ctx.font = `800 31px ${SANS}`;
  ctx.fillText('TreinaPro', W - PAD - 24, H - 112);

  return await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('toBlob falhou'))), 'image/png')
  );
}

function loadImage(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('não foi possível abrir a foto'));
    };
    image.src = url;
  });
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = next;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function truncate(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let value = text;
  while (value.length > 1 && ctx.measureText(`${value}…`).width > maxWidth) value = value.slice(0, -1);
  return `${value}…`;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
