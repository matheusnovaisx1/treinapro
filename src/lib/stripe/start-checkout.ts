import { toast } from 'sonner';
import type { PlanId } from '@/lib/plans';

/** Leva o personal ao Stripe para assinar ou trocar de plano; avisa se não der certo. */
export async function startCheckout(tier: PlanId) {
  try {
    const res = await fetch('/api/stripe/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tier }),
    });
    const body = await res.json();
    if (body.url) {
      window.location.href = body.url;
      return;
    }
    toast.error(
      body.error === 'PLAN_CHANGE_UNAVAILABLE'
        ? 'Não foi possível trocar de plano agora. Sua assinatura atual continua igual e nada foi cobrado.'
        : 'Não foi possível abrir o pagamento. Tente de novo.'
    );
  } catch {
    toast.error('Não foi possível abrir o pagamento. Tente de novo.');
  }
}
