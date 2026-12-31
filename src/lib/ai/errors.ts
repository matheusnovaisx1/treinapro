const MESSAGES: Record<string, string> = {
  PAID_ONLY: 'Você já usou seu treino grátis com IA.',
  LIMIT_REACHED: 'Você chegou ao limite do período. Tente de novo daqui a alguns dias.',
  TOO_MANY: 'Foram muitas tentativas hoje. Tente amanhã.',
  APP_BUSY: 'Muita gente está usando a IA hoje. Tente amanhã.',
  IN_PROGRESS: 'Seu pedido anterior ainda está sendo feito. Abra esta tela de novo em um minuto.',
  NOT_ENOUGH: 'Faça pelo menos 3 treinos para a IA ter o que olhar.',
  AI_FAILED: 'A IA não conseguiu responder agora. Tente de novo: esta tentativa não gastou seu treino.',
};

/** Chama /api/ia. Devolve a frase do erro, ou null se deu certo. */
export async function callAi(body: object): Promise<string | null> {
  const res = await fetch('/api/ia', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null);
  if (res?.ok) return null;
  const code = (await res?.json().catch(() => null))?.error;
  return MESSAGES[code] ?? 'Não deu certo. Verifique sua internet e tente de novo.';
}
