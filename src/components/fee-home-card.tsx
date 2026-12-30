import { Wallet } from 'lucide-react';
import { LinkCard } from '@/components/link-card';
import { brl, dueText, feeStatus, type FeeCharge, type FeeMine } from '@/lib/fees';
import { dayInBrasilia, plural } from '@/lib/utils';

const SOON_DAYS = 5;

/** A mensalidade mais antiga que está atrasada ou perto de vencer. */
export function feeToPay(fee: FeeMine | null, now = new Date()) {
  const today = dayInBrasilia(now);
  const limit = dayInBrasilia(new Date(now.getTime() + SOON_DAYS * 86_400_000));
  return fee?.charges.filter((c) => ['aberta', 'atrasada'].includes(feeStatus(c, today)) && c.due_on <= limit).at(-1);
}

export function StudentFeeCard({ charge }: { charge: FeeCharge }) {
  return (
    <LinkCard
      href="/aluno/mensalidade"
      icon={<Wallet className="h-5 w-5" />}
      title={`Mensalidade de ${brl(charge.amount_cents)}`}
      text={`${dueText(charge.due_on, dayInBrasilia(new Date()))}. Toque para pagar.`}
    />
  );
}

/** O que o personal tem para cobrar ou confirmar. Nulo quando está tudo em dia. */
export function feesToSolve(row: { late: number; informed: number } | undefined): string | null {
  const { late = 0, informed = 0 } = row ?? {};
  return [informed && `${plural(informed, 'pagamento')} para confirmar`, late && plural(late, 'atrasada')].filter(Boolean).join(' e ') || null;
}
