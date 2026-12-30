import type { TextLine } from '@/lib/workout-import';

export type PdfItem = { str: string; transform: number[]; width: number };

// O MFit grava letras ligadas ("ff" de Stiff) como um caractere vazio. As palavras
// conhecidas dizem quais eram; sem pista, "ff" é a mais comum.
const LINKED: [RegExp, string][] = [
  [/^(sco|ba.le|ke.le|bu)/i, 'tt'],
  [/^(li|deadli|shi)/i, 'ft'],
];
function fixLinkedLetters(text: string) {
  return text.replace(/[^\s\u0000]*\u0000\S*/g, (word) =>
    word.replace(/\u0000/g, LINKED.find(([start]) => start.test(word.replace(/\u0000/g, '.')))?.[1] ?? 'ff'),
  );
}

/** Junta os pedaços de texto de uma página em linhas, de cima para baixo. */
export function itemsToLines(items: PdfItem[]): TextLine[] {
  const rows: { y: number; size: number; cells: { x: number; end: number; str: string }[] }[] = [];
  for (const item of items) {
    if (!item.str.trim()) continue;
    const [, , c, d, x, y] = item.transform;
    const size = Math.hypot(c, d) || 1;
    const row = rows.find((r) => Math.abs(r.y - y) < Math.min(r.size, size) * 0.4);
    const cell = { x, end: x + item.width, str: item.str };
    if (row) {
      row.cells.push(cell);
      row.size = Math.max(row.size, size);
    } else rows.push({ y, size, cells: [cell] });
  }
  rows.sort((a, b) => b.y - a.y);

  return rows.flatMap((row, i) => {
    let text = '';
    let end = 0;
    for (const cell of row.cells.sort((a, b) => a.x - b.x)) {
      // Letras ligadas ("fi") vêm em pedaços separados, sem espaço entre eles.
      if (text && cell.x - end > row.size * 0.15) text += ' ';
      text += cell.str;
      end = cell.end;
    }
    // Ícones usam letras de uma faixa reservada, sem significado fora da fonte deles.
    text = fixLinkedLetters(text).replace(/[\u0001-\u001f\ue000-\uf8ff]/g, '').replace(/\s+/g, ' ').trim();
    return text ? [{ text, size: row.size, gap: i ? (rows[i - 1].y - row.y) / row.size : 3 }] : [];
  });
}

const MAX_PAGES = 30;

/** Lê o texto de um PDF no próprio aparelho: o arquivo não é enviado a lugar nenhum. */
export async function readPdf(file: File): Promise<TextLine[]> {
  // Só é baixado quando alguém importa um treino. A versão "legacy" atende o iOS 16.4.
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/legacy/build/pdf.worker.min.mjs', import.meta.url).toString();
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  try {
    const doc = await task.promise;
    const lines: TextLine[] = [];
    for (let n = 1; n <= Math.min(doc.numPages, MAX_PAGES); n++) {
      const { items } = await (await doc.getPage(n)).getTextContent();
      lines.push(...itemsToLines(items.filter((i) => 'str' in i) as PdfItem[]));
    }
    return lines;
  } finally {
    await task.destroy();
  }
}
