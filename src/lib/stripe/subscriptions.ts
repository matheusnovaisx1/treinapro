import type Stripe from 'stripe';
import { stripe } from '@/lib/stripe/client';
import { PLAN_TIERS, type PlanId } from '@/lib/plans';

export type PaidPlanId = Exclude<PlanId, 'free'>;

// Status que dão acesso ao plano pago.
const ENTITLED: Stripe.Subscription.Status[] = ['active', 'trialing'];
// Status em que a assinatura ainda existe e pode voltar a cobrar. Com uma destas,
// o cliente nunca deve abrir um novo checkout.
const LIVE: Stripe.Subscription.Status[] = [...ENTITLED, 'past_due', 'unpaid', 'paused'];

export const isEntitled = (sub: Stripe.Subscription) => ENTITLED.includes(sub.status);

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

/** Assinaturas de plano ainda vivas do cliente: as que dão acesso primeiro, depois as mais novas. */
export async function listLivePlanSubscriptions(customerId: string): Promise<Stripe.Subscription[]> {
  const { data } = await stripe.subscriptions.list({ customer: customerId, status: 'all', limit: 100 });
  return data
    .filter((sub) => LIVE.includes(sub.status) && getSubscriptionTier(sub) !== null)
    .sort((a, b) => Number(isEntitled(b)) - Number(isEntitled(a)) || b.created - a.created);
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
  const paid = isEntitled(sub);
  await stripe.subscriptions.cancel(sub.id, { prorate: paid, invoice_now: paid });
}
