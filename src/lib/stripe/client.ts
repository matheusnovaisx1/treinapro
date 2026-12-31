import Stripe from 'stripe';

// Sem a chave, o SDK lança erro já no import e derrubaria também a exclusão de conta.
// Com o valor falso, só as chamadas ao Stripe falham.
export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || 'sk_nao_configurada', {
  apiVersion: '2026-12-16.endive',
});
