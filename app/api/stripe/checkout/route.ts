import { createHash } from 'node:crypto';
import { NextResponse } from 'next/server';
import { stripe } from '@/lib/stripe/client';
import {
  expireOpenPlanCheckouts,
  getSubscriptionTier,
  isPaid,
  listLivePlanSubscriptions,
} from '@/lib/stripe/subscriptions';
import { createAdminClient, createClient } from '@/lib/supabase/server';
import { getPlanTier, type PlanId } from '@/lib/plans';

// POST /api/stripe/checkout  { tier: 'pro' | 'premium' }
// Sem assinatura: cria uma sessão do Stripe Checkout.
// Com assinatura: abre o portal do Stripe para trocar o plano da assinatura que já
// existe. Nunca abre um segundo checkout, que geraria cobrança dupla.
export async function POST(request: Request) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'UNAUTHENTICATED' }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));
  const tier: PlanId = body.tier === 'pro' ? 'pro' : 'premium';
  const plan = getPlanTier(tier);
  const priceId = plan.stripePriceEnvVar ? process.env[plan.stripePriceEnvVar] : undefined;

  if (!priceId) {
    return NextResponse.json({ error: 'PLAN_NOT_CONFIGURED' }, { status: 500 });
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('email, full_name, stripe_customer_id, role')
    .eq('id', user.id)
    .single();

  if (!profile || profile.role !== 'personal') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const planPageUrl = `${process.env.NEXT_PUBLIC_APP_URL}/personal/configuracoes/plano`;
  let customerId = profile.stripe_customer_id ?? undefined;

  if (customerId) {
    // Expira antes de listar: se um checkout acabou de ser pago em outra aba, a
    // assinatura dele já aparece na lista abaixo.
    await expireOpenPlanCheckouts(customerId).catch((err) =>
      console.error('Falha ao expirar checkouts abertos:', err)
    );

    const [current] = await listLivePlanSubscriptions(customerId);

    if (current) {
      // Pagamento pendente ou já no plano pedido: o portal resolve, sem trocar nada.
      if (!isPaid(current) || getSubscriptionTier(current) === tier) {
        const portal = await stripe.billingPortal.sessions.create({ customer: customerId, return_url: planPageUrl });
        return NextResponse.json({ url: portal.url });
      }

      try {
        // O Stripe mostra o valor proporcional e só troca depois da confirmação.
        const portal = await stripe.billingPortal.sessions.create({
          customer: customerId,
          return_url: planPageUrl,
          flow_data: {
            type: 'subscription_update_confirm',
            subscription_update_confirm: {
              subscription: current.id,
              items: [{ id: current.items.data[0].id, price: priceId, quantity: 1 }],
            },
            after_completion: { type: 'redirect', redirect: { return_url: `${planPageUrl}?changed=1` } },
          },
        });
        return NextResponse.json({ url: portal.url });
      } catch (err) {
        // Causa mais provável: troca de plano desativada no portal (ver README).
        console.error('Falha ao abrir a troca de plano no portal do Stripe:', err);
        return NextResponse.json({ error: 'PLAN_CHANGE_UNAVAILABLE' }, { status: 409 });
      }
    }
  } else {
    const params = {
      email: profile.email,
      name: profile.full_name ?? undefined,
      metadata: { supabase_user_id: user.id },
    };
    // Mesma chave para os mesmos dados: dois cliques seguidos não criam dois clientes.
    const idempotencyKey = `customer-${createHash('sha256').update(JSON.stringify(params)).digest('hex')}`;
    const customer = await stripe.customers.create(params, { idempotencyKey });
    customerId = customer.id;

    // Client admin: o usuário não pode gravar nesta coluna (ver migration 015).
    // Sem o cliente salvo, a próxima chamada criaria outro e não veria esta assinatura.
    const { error } = await createAdminClient()
      .from('profiles')
      .update({ stripe_customer_id: customerId })
      .eq('id', user.id);
    if (error) {
      console.error('Falha ao salvar o cliente do Stripe:', error);
      return NextResponse.json({ error: 'CUSTOMER_NOT_SAVED' }, { status: 500 });
    }
  }

  const session = await stripe.checkout.sessions.create({
    mode: 'subscription',
    customer: customerId,
    line_items: [{ price: priceId, quantity: 1 }],
    success_url: `${planPageUrl}?success=1`,
    cancel_url: `${planPageUrl}?canceled=1`,
    metadata: { supabase_user_id: user.id, plan_tier: tier },
    subscription_data: { metadata: { supabase_user_id: user.id, plan_tier: tier } },
  });

  return NextResponse.json({ url: session.url });
}
