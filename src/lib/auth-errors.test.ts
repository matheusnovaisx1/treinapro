import { describe, expect, it } from 'vitest';
import { authErrorMessage } from './auth-errors';

describe('authErrorMessage', () => {
  it('traduz os erros mais comuns', () => {
    expect(authErrorMessage('Invalid login credentials')).toMatch(/senha incorretos/);
    expect(authErrorMessage('Email not confirmed')).toMatch(/Confirme seu e-mail/);
    expect(authErrorMessage('User already registered')).toMatch(/já tem uma conta/);
    expect(authErrorMessage('Email rate limit exceeded')).toMatch(/Espere um minuto/);
  });

  it('nunca mostra o texto original em inglês', () => {
    expect(authErrorMessage('Something odd')).toMatch(/Algo deu errado/);
    expect(authErrorMessage(undefined)).toMatch(/Algo deu errado/);
  });
});
