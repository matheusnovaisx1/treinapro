/** Só no servidor: sem o Stripe configurado ninguém consegue assinar. */
export function paidPlansOpen(): boolean {
  return !!process.env.STRIPE_PRO_PRICE_ID;
}
