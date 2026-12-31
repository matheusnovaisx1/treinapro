import type Stripe from 'stripe';
import { stripe } from '@/lib/stripe/client';
import { PLAN_TIERS, type PlanId } from '@/lib/plans';

export type PaidPlanId = Exclude<PlanId, 'free'>;

// Do melhor para o pior. Em todos, a assinatura ainda existe e pode voltar a cobrar:
// com uma destas, o cliente nunca deve abrir um novo checkout.
const LIVE = ['active', 'trialing', 'past_due', 'unpaid', 'paused'];

/** Assinatura em dia. */
export const isPaid = (sub: Stripe.Subscription) => ['active', 'trialing'].includes(sub.status);

/** A renovação falhou e o Stripe ainda está tentando cobrar. */
export const isRetrying = (sub: Stripe.Subscription) => sub.status === 'past_due';

/** Mantém o acesso ao plano pago, inclusive durante as novas tentativas de cobrança. */
export const isEntitled = (sub: Stripe.Subscription) => isPaid(sub) || isRetrying(sub);

/**
 * Plano do app a que a assinatura corresponde, ou null se ela não for de um plano
 * (ex.: outro produto recorrente no mesmo cliente).
 * O preço vem antes do metadata porque a troca pelo portal muda só o preço.
 */
export function getSubscriptionTier(sub: Stripe.Subscription): PaidPlanId | null {
  const priceId = sub.items.data[0]?.price.id;
  const byPrice = PLAN_TIERS.find((p) => p.stripePriceEnvVar && process.env[p.stripePriceEnvVar] === priceId);
  if (byPrice) return byPrice.id as PaidPlanId;

  const tier = sub.metadata?.plan_tier;
  return tier === 'pro' || tier === 'premium' ? tier : null;
}

/** Assinaturas de plano ainda vivas do cliente: as em melhor situação primeiro, depois as mais novas. */
export async function listLivePlanSubscriptions(customerId: string): Promise<Stripe.Subscription[]> {
  const { data } = await stripe.subscriptions.list({ customer: customerId, status: 'all', limit: 100 });
  const rank = (sub: Stripe.Subscription) => (isPaid(sub) ? 0 : LIVE.indexOf(sub.status));
  return data
    .filter((sub) => LIVE.includes(sub.status) && getSubscriptionTier(sub) !== null)
    .sort((a, b) => rank(a) - rank(b) || b.created - a.created);
}

/** Invalida checkouts de plano ainda abertos (ex.: em outra aba), para que só um possa ser pago. */
export async function expireOpenPlanCheckouts(customerId: string) {
  const { data } = await stripe.checkout.sessions.list({ customer: customerId, status: 'open', limit: 100 });
  await Promise.all(
    data
      .filter((session) => session.mode === 'subscription' && session.metadata?.plan_tier)
      .map((session) => stripe.checkout.sessions.expire(session.id))
  );
}

/**
 * Cancela na hora uma assinatura duplicada. Se ela estava paga, o tempo não usado vira
 * crédito no saldo do cliente; se estava em atraso, não há o que creditar.
 */
export async function cancelDuplicateSubscription(sub: Stripe.Subscription) {
  const paid = isPaid(sub);
  await stripe.subscriptions.cancel(sub.id, { prorate: paid, invoice_now: paid });
}

/** Para avisar na tela que a renovação falhou. Se o Stripe não responder, não avisa. */
export async function hasFailedRenewal(customerId: string | null | undefined): Promise<boolean> {
  if (!customerId) return false;
  try {
    const [current] = await listLivePlanSubscriptions(customerId);
    return !!current && isRetrying(current);
  } catch (err) {
    console.error('Falha ao consultar a assinatura no Stripe:', err);
    return false;
  }
}

/** A assinatura de plano que gerou um pagamento e se ele é da cobrança mais recente dela. */
async function findPlanSubscriptionByPayment(paymentIntentId: string) {
  const { data } = await stripe.invoicePayments.list({
    payment: { type: 'payment_intent', payment_intent: paymentIntentId },
    limit: 1,
  });
  const invoice = data[0]?.invoice;
  if (!invoice) return null;
  const invoiceId = typeof invoice === 'string' ? invoice : invoice.id;

  const { parent } = await stripe.invoices.retrieve(invoiceId);
  const ref = parent?.subscription_details?.subscription;
  if (!ref) return null;

  const subscription = await stripe.subscriptions.retrieve(typeof ref === 'string' ? ref : ref.id);
  if (getSubscriptionTier(subscription) === null) return null;

  const latest = subscription.latest_invoice;
  return { subscription, isLatest: (typeof latest === 'string' ? latest : latest?.id) === invoiceId };
}

/**
 * Encerra o plano quando o dinheiro voltou: contestação no cartão (qualquer cobrança) ou
 * estorno total da cobrança mais recente. Estornar um mês antigo não encerra o plano.
 * O evento `customer.subscription.deleted` que vem em seguida atualiza o perfil.
 */
export async function cancelPlanAfterMoneyBack(
  paymentIntent: string | { id: string } | null,
  reason: 'dispute' | 'refund'
) {
  if (!paymentIntent) return;
  const found = await findPlanSubscriptionByPayment(typeof paymentIntent === 'string' ? paymentIntent : paymentIntent.id);
  if (!found || !LIVE.includes(found.subscription.status)) return;
  if (reason === 'refund' && !found.isLatest) return;
  await stripe.subscriptions.cancel(found.subscription.id, { prorate: false, invoice_now: false });
}
