/** Plano pago de quem treina sem personal. O preço ainda não foi à venda: ver paidPlansOpen(). */
export const AI_PRICE = 14.9;

/** Só no servidor. Sem a chave, nada de IA aparece no app. */
export const aiEnabled = () => !!process.env.ANTHROPIC_API_KEY;

/** Pedidos por dia no app inteiro: trava de gasto. */
export const AI_DAILY_CAP = 200;
