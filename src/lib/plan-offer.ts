import { PLAN_TIERS, type PlanTier } from '@/lib/plans';

// Planos pagos já aprovados, que abrem junto com a cobrança (PR 17 e migration 021).
// Até lá, plans.ts segue com os limites que o banco aplica hoje, e as telas mostram estes
// como "em breve". Quando plans.ts tiver os valores novos, apague esta lista.
const UPCOMING_PAID: PlanTier[] = [
  {
    id: 'pro',
    name: 'Pro',
    price: 39.9,
    studentLimit: null,
    features: ['Alunos ilimitados', 'Tudo do plano Grátis'],
  },
  {
    id: 'premium',
    name: 'Premium',
    price: 59.9,
    studentLimit: null,
    features: ['Tudo do plano Pro', 'Sua logo e sua cor no app do aluno', 'Página pública para captar alunos', 'Relatório do aluno em PDF'],
  },
];

/** Alunos no plano Grátis quando a cobrança abrir (migration 021). */
export const UPCOMING_FREE_LIMIT = 3;

/** Só no servidor: sem o Stripe configurado ninguém consegue assinar. */
export function paidPlansOpen(): boolean {
  return !!process.env.STRIPE_PRO_PRICE_ID;
}

/** Os planos que as telas mostram: os que dá para assinar ou, antes da cobrança, os que vêm aí. */
export function offeredPlans(paidOpen: boolean): PlanTier[] {
  return paidOpen ? PLAN_TIERS : [...PLAN_TIERS.filter((p) => p.id === 'free'), ...UPCOMING_PAID];
}
