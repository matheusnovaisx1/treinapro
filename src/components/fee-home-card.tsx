import { Wallet } from 'lucide-react';
import { LinkCard } from '@/components/link-card';
import { brl, dueText, feeStatus, type FeeCharge, type FeeMine } from '@/lib/fees';
import { createClient } from '@/lib/supabase/server';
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

/** No início do personal: só aparece quando há o que confirmar ou cobrar. */
export async function PersonalFeeCard() {
  const { data } = await createClient().rpc('fee_overview');
  const { late = 0, informed = 0 } = data?.[0] ?? {};
  if (!late && !informed) return null;
  const parts = [informed && `${plural(informed, 'pagamento')} para confirmar`, late && plural(late, 'atrasada')].filter(Boolean);
  return (
    <LinkCard href="/personal/mensalidades" icon={<Wallet className="h-5 w-5" />} title="Mensalidades" text={`${parts.join(' e ')}.`} />
  );
}
