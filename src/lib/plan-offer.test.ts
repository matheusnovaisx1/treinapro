import { afterEach, expect, it, vi } from 'vitest';
import { paidPlansOpen } from './plan-offer';

afterEach(() => vi.unstubAllEnvs());

it('sem o Stripe, a venda está fechada', () => {
  vi.stubEnv('STRIPE_PRO_PRICE_ID', '');
  expect(paidPlansOpen()).toBe(false);
  vi.stubEnv('STRIPE_PRO_PRICE_ID', 'price_1');
  expect(paidPlansOpen()).toBe(true);
});
