import { Badge } from '@/components/ui/badge';
import type { LessonStatus } from '@/lib/lessons';

const LOOK: Record<LessonStatus, { variant: 'secondary' | 'success' | 'gold' | 'outline'; personal: string; aluno: string }> = {
  marcada: { variant: 'secondary', personal: 'Falta confirmar', aluno: 'Confirme' },
  confirmada: { variant: 'success', personal: 'Confirmada', aluno: 'Confirmada' },
  remarcar: { variant: 'gold', personal: 'Quer remarcar', aluno: 'Esperando resposta' },
  cancelada: { variant: 'outline', personal: 'Cancelada', aluno: 'Cancelada' },
};

export function LessonStatusBadge({ status, as }: { status: LessonStatus; as: 'personal' | 'aluno' }) {
  return <Badge variant={LOOK[status].variant}>{LOOK[status][as]}</Badge>;
}
