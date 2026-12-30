export const ASSESSMENT_TYPES = [
  { value: 'morfologica', label: 'Morfológica (dobras/medidas)', short: 'Medidas' },
  { value: 'postural', label: 'Postural', short: 'Postural' },
  { value: 'neuromotora', label: 'Neuromotora', short: 'Neuromotora' },
  { value: 'fotos', label: 'Fotos de progresso', short: 'Fotos de progresso' },
];

export const assessmentLabel = (type: string) => ASSESSMENT_TYPES.find((t) => t.value === type)?.short ?? type;

/** Pedida pelo personal e ainda sem nenhuma medida nem foto do aluno. */
export function isPendingAssessment(a: { requested: boolean; data: unknown; images: string[] | null }) {
  return a.requested && !Object.keys((a.data as object | null) ?? {}).length && !(a.images ?? []).length;
}

/** "62,5 kg" vira 62.5, para o gráfico. */
export function measureNumber(value: unknown): number | null {
  const n = parseFloat(String(value ?? '').replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

/** Nome aceito pelo Storage: acento e alguns símbolos fazem o envio da foto falhar. */
export function safeFileName(name: string): string {
  return (
    name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9._-]+/g, '-')
      .slice(-80) || 'foto'
  );
}
