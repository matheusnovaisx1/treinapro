import { NextResponse } from 'next/server';
import Stripe from 'stripe';
import { stripe } from '@/lib/stripe/client';
import {
  cancelDuplicateSubscription,
  cancelPlanAfterMoneyBack,
  getSubscriptionTier,
  isEntitled,
  isPaid,
  listLivePlanSubscriptions,
} from '@/lib/stripe/subscriptions';
import { createAdminClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';

// POST /api/stripe/webhook
// Mantém profiles.plan sincronizado com o status da assinatura no Stripe.
// Configure este endpoint no Dashboard do Stripe (ou via `stripe listen` em dev)
// assinando: checkout.session.completed, customer.subscription.updated,
// customer.subscription.deleted, charge.refunded, charge.dispute.created.
export async function POST(request: Request) {
  const body = await request.text();
  const signature = request.headers.get('stripe-signature');

  if (!signature) {
    return NextResponse.json({ error: 'MISSING_SIGNATURE' }, { status: 400 });
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, signature, process.env.STRIPE_WEBHOOK_SECRET!);
  } catch (err: any) {
    return NextResponse.json({ error: `Webhook signature verification failed: ${err.message}` }, { status: 400 });
  }

  switch (event.type) {
    case 'checkout.session.completed': {
      const session = event.data.object as Stripe.Checkout.Session;
      // Ignora checkouts que não são de plano (ex.: pagamentos avulsos).
      if (session.mode !== 'subscription' || !session.metadata?.plan_tier || !session.customer) break;

      const [current, ...duplicates] = await syncPlan(session.customer, session.metadata.supabase_user_id);
      // Rede de segurança: se mesmo assim houver mais de uma, fica só a mais nova.
      if (current && isPaid(current)) {
        for (const duplicate of duplicates) await cancelDuplicateSubscription(duplicate);
      }
      break;
    }

    case 'customer.subscription.updated':
    case 'customer.subscription.deleted': {
      const subscription = event.data.object as Stripe.Subscription;
      if (getSubscriptionTier(subscription) === null) break;
      await syncPlan(subscription.customer, subscription.metadata?.supabase_user_id);
      break;
    }

    case 'charge.refunded': {
      const charge = event.data.object as Stripe.Charge;
      // `refunded` só é true no estorno total; o parcial mantém o plano.
      if (charge.refunded) await cancelPlanAfterMoneyBack(charge.payment_intent, 'refund');
      break;
    }

    case 'charge.dispute.created': {
      const dispute = event.data.object as Stripe.Dispute;
      await cancelPlanAfterMoneyBack(dispute.payment_intent, 'dispute');
      break;
    }

    default:
      break;
  }

  return NextResponse.json({ received: true });
}

/**
 * Grava no perfil o plano que o cliente tem agora no Stripe. Consulta o estado atual em
 * vez de confiar no evento, que pode chegar fora de ordem ou ser de uma assinatura antiga
 * (o cancelamento do Pro não pode derrubar um Premium ativo).
 * Se algo falhar, lança erro: a resposta 500 faz o Stripe reenviar o evento.
 */
async function syncPlan(customer: string | { id: string }, userId?: string) {
  const customerId = typeof customer === 'string' ? customer : customer.id;
  const subscriptions = await listLivePlanSubscriptions(customerId);
  const current = subscriptions[0];
  const plan = current && isEntitled(current) ? getSubscriptionTier(current)! : 'free';

  const update = createAdminClient()
    .from('profiles')
    .update({ plan, stripe_subscription_id: current?.id ?? null, stripe_customer_id: customerId });
  const { error } = await (userId ? update.eq('id', userId) : update.eq('stripe_customer_id', customerId));
  if (error) throw new Error(`Falha ao sincronizar o plano: ${error.message}`);

  return subscriptions;
}
