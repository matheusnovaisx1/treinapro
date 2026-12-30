import { afterEach, describe, expect, it, vi } from 'vitest';
import { offeredPlans, paidPlansOpen } from './plan-offer';
import { PLAN_TIERS } from './plans';

describe('planos mostrados', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('sem o Stripe, a venda está fechada', () => {
    vi.stubEnv('STRIPE_PRO_PRICE_ID', '');
    expect(paidPlansOpen()).toBe(false);
    vi.stubEnv('STRIPE_PRO_PRICE_ID', 'price_1');
    expect(paidPlansOpen()).toBe(true);
  });

  it('antes da cobrança, mostra o Grátis que vale hoje e os preços aprovados', () => {
    const plans = offeredPlans(false);
    expect(plans.map((p) => [p.id, p.price])).toEqual([
      ['free', 0],
      ['pro', 39.9],
      ['premium', 59.9],
    ]);
    expect(plans[0]).toBe(PLAN_TIERS[0]);
  });

  it('com a cobrança aberta, mostra exatamente o que é vendido', () => {
    expect(offeredPlans(true)).toBe(PLAN_TIERS);
  });
});
