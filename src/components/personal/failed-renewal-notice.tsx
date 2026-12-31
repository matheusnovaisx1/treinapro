import { CreditCard } from 'lucide-react';
import { LinkCard } from '@/components/link-card';
import { hasFailedRenewal } from '@/lib/stripe/subscriptions';

/** Avisa que a renovação do plano falhou. O plano segue ativo enquanto o Stripe tenta de novo. */
export async function FailedRenewalNotice({ customerId, onPlanPage }: { customerId?: string | null; onPlanPage?: boolean }) {
  if (!(await hasFailedRenewal(customerId))) return null;

  if (onPlanPage) {
    return (
      <p role="alert" className="rounded-3xl border border-gold bg-card p-4 text-sm">
        <strong>Não conseguimos cobrar a renovação do seu plano.</strong> Ele continua ativo enquanto tentamos de novo.
        Para não perder o acesso, toque em &quot;Gerenciar assinatura&quot; e troque o cartão.
      </p>
    );
  }
  return (
    <LinkCard
      href="/personal/configuracoes/plano"
      icon={<CreditCard className="h-5 w-5" />}
      title="Pagamento não aprovado"
      text="Atualize o cartão para não perder seu plano."
      tone="gold"
    />
  );
}
