// Fonte única dos planos. Se mudar limite/preço aqui, replique também no trigger
// `enforce_student_plan_limit` em supabase/schema.sql (o Postgres não lê este arquivo).
// O preço cobrado é o do Stripe: ao mudar aqui, crie o preço novo lá também.

export type PlanId = 'free' | 'pro' | 'premium';

export type PlanTier = {
  id: PlanId;
  name: string;
  price: number;
  studentLimit: number | null; // null = ilimitado
  features: string[];
  stripePriceEnvVar?: 'STRIPE_PRO_PRICE_ID' | 'STRIPE_PREMIUM_PRICE_ID';
};

export const PLAN_TIERS: PlanTier[] = [
  {
    id: 'free',
    name: 'Grátis',
    price: 0,
    studentLimit: 3,
    features: ['Até 3 alunos ativos', 'Treinos, anamnese e avaliações ilimitados', 'Gráficos de evolução', 'Chat com o aluno'],
  },
  {
    id: 'pro',
    name: 'Pro',
    price: 39.9,
    studentLimit: null,
    features: ['Alunos ilimitados', 'Tudo do plano Grátis'],
    stripePriceEnvVar: 'STRIPE_PRO_PRICE_ID',
  },
  {
    id: 'premium',
    name: 'Premium',
    price: 59.9,
    studentLimit: null,
    features: ['Tudo do plano Pro', 'Sua logo e sua cor no app do aluno', 'Página pública para captar alunos', 'Relatório do aluno em PDF'],
    stripePriceEnvVar: 'STRIPE_PREMIUM_PRICE_ID',
  },
];

export function getPlanTier(id: PlanId): PlanTier {
  return PLAN_TIERS.find((p) => p.id === id) ?? PLAN_TIERS[0];
}

/** Marca própria, página pública e relatório em PDF são só do Premium (a página pública também é barrada no banco). */
export function hasPremiumFeatures(plan: PlanId | null | undefined): boolean {
  return plan === 'premium';
}

/** Retorna o próximo plano acima do atual (para sugestão de upgrade). */
export function getNextTier(id: PlanId): PlanTier | null {
  const index = PLAN_TIERS.findIndex((p) => p.id === id);
  return PLAN_TIERS[index + 1] ?? null;
}
