import { beforeEach, describe, expect, it, vi } from 'vitest';

// Stripe e Supabase em memória: nenhum teste usa rede nem chaves reais.
const h = vi.hoisted(() => ({
  profile: {} as Record<string, any>,
  subs: [] as any[],
  openSessions: [] as any[],
  dbError: null as null | { message: string },
  stripe: {} as any,
}));

vi.mock('@/lib/stripe/client', () => ({ stripe: h.stripe }));
vi.mock('@/lib/supabase/server', () => {
  const client = () => ({
    auth: { getUser: async () => ({ data: { user: { id: 'user_1' } } }) },
    from: () => ({
      select: () => ({ eq: () => ({ single: async () => ({ data: { ...h.profile } }) }) }),
      update: (values: any) => ({
        eq: async (column: string, value: string) => {
          if (!h.dbError && h.profile[column] === value) Object.assign(h.profile, values);
          return { error: h.dbError };
        },
      }),
    }),
  });
  return { createClient: client, createAdminClient: client };
});

import { POST as checkout } from './checkout/route';
import { POST as webhook } from './webhook/route';

const sub = (id: string, price: string, over: any = {}) => ({
  id,
  customer: 'cus_1',
  status: 'active',
  created: 1,
  metadata: { supabase_user_id: 'user_1', plan_tier: price === 'price_pro' ? 'pro' : 'premium' },
  items: { data: [{ id: `si_${id}`, price: { id: price } }] },
  ...over,
});

const requestPlan = (tier: string) =>
  checkout(new Request('http://localhost', { method: 'POST', body: JSON.stringify({ tier }) }));

const sendEvent = (type: string, object: any) =>
  webhook(
    new Request('http://localhost', {
      method: 'POST',
      headers: { 'stripe-signature': 'fake' },
      body: JSON.stringify({ type, data: { object } }),
    })
  );

const planSession = {
  mode: 'subscription',
  customer: 'cus_1',
  metadata: { supabase_user_id: 'user_1', plan_tier: 'premium' },
};

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  process.env.STRIPE_PRO_PRICE_ID = 'price_pro';
  process.env.STRIPE_PREMIUM_PRICE_ID = 'price_premium';
  process.env.STRIPE_WEBHOOK_SECRET = 'fake';
  h.profile = { id: 'user_1', role: 'personal', email: 'a@b.c', plan: 'free', stripe_customer_id: 'cus_1' };
  h.subs = [];
  h.openSessions = [];
  h.dbError = null;
  Object.assign(h.stripe, {
    customers: { create: vi.fn(async () => ({ id: 'cus_1' })) },
    subscriptions: {
      list: vi.fn(async () => ({ data: h.subs })),
      retrieve: vi.fn(async (id: string) => h.subs.find((s) => s.id === id)),
      cancel: vi.fn(async (id: string) => {
        h.subs.find((s) => s.id === id).status = 'canceled';
      }),
    },
    checkout: {
      sessions: {
        create: vi.fn(async () => ({ url: 'checkout' })),
        list: vi.fn(async () => ({ data: h.openSessions })),
        expire: vi.fn(async () => ({})),
      },
    },
    billingPortal: { sessions: { create: vi.fn(async () => ({ url: 'portal' })) } },
    invoicePayments: { list: vi.fn(async () => ({ data: [{ invoice: 'in_1' }] })) },
    invoices: { retrieve: vi.fn(async () => ({ parent: { subscription_details: { subscription: 'sub_1' } } })) },
    webhooks: { constructEvent: (body: string) => JSON.parse(body) },
  });
});

describe('POST /api/stripe/checkout', () => {
  it('abre o checkout para quem não tem assinatura e salva o cliente novo', async () => {
    h.profile.stripe_customer_id = null;
    expect(await (await requestPlan('pro')).json()).toEqual({ url: 'checkout' });
    expect(h.profile.stripe_customer_id).toBe('cus_1');
  });

  it('não abre o checkout se o cliente novo não pôde ser salvo', async () => {
    h.profile.stripe_customer_id = null;
    h.dbError = { message: 'x' };
    expect((await requestPlan('pro')).status).toBe(500);
    expect(h.stripe.checkout.sessions.create).not.toHaveBeenCalled();
  });

  it.each([
    ['price_pro', 'premium', 'price_premium'],
    ['price_premium', 'pro', 'price_pro'],
  ])('de %s para %s troca a assinatura existente, sem novo checkout', async (from, tier, to) => {
    h.subs = [sub('sub_1', from)];
    expect(await (await requestPlan(tier)).json()).toEqual({ url: 'portal' });
    expect(h.stripe.checkout.sessions.create).not.toHaveBeenCalled();
    expect(h.stripe.billingPortal.sessions.create.mock.calls[0][0].flow_data.subscription_update_confirm).toEqual({
      subscription: 'sub_1',
      items: [{ id: 'si_sub_1', price: to, quantity: 1 }],
    });
  });

  it.each(['past_due', 'unpaid', 'paused'])('com assinatura %s abre o portal comum', async (status) => {
    h.subs = [sub('sub_1', 'price_pro', { status })];
    await requestPlan('premium');
    expect(h.stripe.checkout.sessions.create).not.toHaveBeenCalled();
    expect(h.stripe.billingPortal.sessions.create.mock.calls[0][0].flow_data).toBeUndefined();
  });

  it('se o portal recusar a troca, devolve erro em vez de abrir outro checkout', async () => {
    h.subs = [sub('sub_1', 'price_pro')];
    h.stripe.billingPortal.sessions.create.mockRejectedValue(new Error('portal desativado'));
    expect((await requestPlan('premium')).status).toBe(409);
    expect(h.stripe.checkout.sessions.create).not.toHaveBeenCalled();
  });

  it('expira só os checkouts de plano que ficaram abertos', async () => {
    h.openSessions = [
      { id: 'cs_plano', ...planSession },
      { id: 'cs_outro', mode: 'payment', metadata: {} },
    ];
    h.subs = [sub('sub_old', 'price_pro', { status: 'canceled' })];
    expect(await (await requestPlan('pro')).json()).toEqual({ url: 'checkout' });
    expect(h.stripe.checkout.sessions.expire.mock.calls).toEqual([['cs_plano']]);
  });
});

describe('POST /api/stripe/webhook', () => {
  it('usa o preço atual, mesmo com metadata antigo', async () => {
    const changed = sub('sub_1', 'price_premium', { metadata: { supabase_user_id: 'user_1', plan_tier: 'pro' } });
    h.subs = [changed];
    await sendEvent('customer.subscription.updated', changed);
    expect(h.profile).toMatchObject({ plan: 'premium', stripe_subscription_id: 'sub_1' });
  });

  it('o fim do Pro antigo não derruba o Premium ativo', async () => {
    const old = sub('sub_1', 'price_pro', { status: 'canceled' });
    h.subs = [sub('sub_2', 'price_premium', { created: 2 }), old];
    await sendEvent('customer.subscription.deleted', old);
    expect(h.profile).toMatchObject({ plan: 'premium', stripe_subscription_id: 'sub_2' });
  });

  it('mantém o plano durante as novas tentativas de cobrança e tira quando elas acabam', async () => {
    h.subs = [sub('sub_1', 'price_pro', { status: 'past_due' })];
    await sendEvent('customer.subscription.updated', h.subs[0]);
    expect(h.profile.plan).toBe('pro');
    h.subs[0].status = 'unpaid';
    await sendEvent('customer.subscription.updated', h.subs[0]);
    expect(h.profile).toMatchObject({ plan: 'free', stripe_subscription_id: 'sub_1' });
  });

  it('checkout novo ainda em atraso não cancela a outra assinatura', async () => {
    h.subs = [sub('sub_1', 'price_pro', { status: 'past_due' }), sub('sub_2', 'price_pro', { status: 'past_due', created: 2 })];
    await sendEvent('checkout.session.completed', planSession);
    expect(h.stripe.subscriptions.cancel).not.toHaveBeenCalled();
  });

  it.each([
    ['estorno total da última cobrança', 'charge.refunded', { refunded: true }, 'in_1', true],
    ['estorno parcial', 'charge.refunded', { refunded: false }, 'in_1', false],
    ['estorno de cobrança antiga', 'charge.refunded', { refunded: true }, 'in_2', false],
    ['contestação', 'charge.dispute.created', {}, 'in_2', true],
  ])('%s', async (_name, type, object, latest_invoice, cancels) => {
    h.subs = [sub('sub_1', 'price_pro', { latest_invoice })];
    await sendEvent(type, { ...object, payment_intent: 'pi_1' });
    await sendEvent(type, { ...object, payment_intent: 'pi_1' });
    expect(h.stripe.subscriptions.cancel).toHaveBeenCalledTimes(cancels ? 1 : 0);
  });

  it('estorno de pagamento que não é de plano não cancela nada', async () => {
    h.stripe.invoicePayments.list.mockResolvedValue({ data: [] });
    h.subs = [sub('sub_1', 'price_pro', { latest_invoice: 'in_1' })];
    await sendEvent('charge.refunded', { refunded: true, payment_intent: 'pi_rank' });
    expect(h.stripe.subscriptions.cancel).not.toHaveBeenCalled();
  });

  it('volta ao grátis quando a única assinatura termina', async () => {
    h.profile.plan = 'pro';
    h.subs = [sub('sub_1', 'price_pro', { status: 'canceled' })];
    await sendEvent('customer.subscription.deleted', h.subs[0]);
    expect(h.profile).toMatchObject({ plan: 'free', stripe_subscription_id: null });
  });

  it('cancela a duplicada, com crédito só do que foi pago, e aguenta reenvio', async () => {
    h.subs = [
      sub('sub_paga', 'price_pro'),
      sub('sub_atrasada', 'price_pro', { status: 'past_due' }),
      sub('sub_nova', 'price_premium', { created: 2 }),
    ];
    await sendEvent('checkout.session.completed', planSession);
    await sendEvent('checkout.session.completed', planSession);
    expect(h.stripe.subscriptions.cancel.mock.calls).toEqual([
      ['sub_paga', { prorate: true, invoice_now: true }],
      ['sub_atrasada', { prorate: false, invoice_now: false }],
    ]);
    expect(h.profile).toMatchObject({ plan: 'premium', stripe_subscription_id: 'sub_nova' });
  });

  it('ignora pagamentos e assinaturas que não são de plano', async () => {
    const other = sub('sub_x', 'price_outro', { metadata: { supabase_user_id: 'user_1' } });
    h.subs = [other];
    await sendEvent('checkout.session.completed', { ...planSession, mode: 'payment', metadata: { supabase_user_id: 'user_1' } });
    await sendEvent('customer.subscription.updated', other);
    expect(h.profile.plan).toBe('free');
    expect(h.stripe.subscriptions.cancel).not.toHaveBeenCalled();
  });

  it('falha no banco vira erro, para o Stripe reenviar', async () => {
    h.dbError = { message: 'fora do ar' };
    h.subs = [sub('sub_1', 'price_pro')];
    await expect(sendEvent('customer.subscription.updated', h.subs[0])).rejects.toThrow('fora do ar');
  });
});
