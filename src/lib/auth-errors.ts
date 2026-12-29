// O Supabase devolve os erros de login/cadastro em inglês. Aqui viram frases
// que dizem à pessoa o que fazer.
const MESSAGES: [RegExp, string][] = [
  [/invalid login credentials/i, 'E-mail ou senha incorretos. Confira e tente de novo.'],
  [/not confirmed/i, 'Confirme seu e-mail pelo link que enviamos antes de entrar.'],
  [/already (been )?registered/i, 'Este e-mail já tem uma conta. Entre com ele ou recupere a senha.'],
  [/should be different/i, 'A nova senha precisa ser diferente da atual.'],
  [/password should be|weak.?password/i, 'Escolha uma senha mais forte, misturando letras e números.'],
  [/rate limit|only request this after|too many requests/i, 'Muitas tentativas seguidas. Espere um minuto e tente de novo.'],
  [/invalid format|unable to validate email|email address .* invalid/i, 'Este e-mail não parece válido.'],
  [/session.*(missing|expired)/i, 'O link expirou. Peça um novo e tente de novo.'],
  [/failed to fetch|network|load failed/i, 'Sem conexão. Verifique sua internet e tente de novo.'],
];

export function authErrorMessage(message?: string | null): string {
  const found = MESSAGES.find(([pattern]) => pattern.test(message ?? ''));
  return found?.[1] ?? 'Algo deu errado. Tente de novo em instantes.';
}
