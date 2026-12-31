import { expect, it, vi } from 'vitest';
import { hasConsent, needsTermsAcceptance } from './consents';
import { legalReady } from './legal';

function client(result: { data: unknown[] | null; error: { message: string } | null }): any {
  const q: any = { limit: async () => result };
  for (const m of ['select', 'eq', 'is']) q[m] = () => q;
  return { from: () => q };
}

it('exige consentimento quando não há registro ou a consulta falha', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  expect(await hasConsent(client({ data: [{ id: '1' }], error: null }), 'u', 'dados_saude')).toBe(true);
  expect(await hasConsent(client({ data: [], error: null }), 'u', 'dados_saude')).toBe(false);
  expect(await hasConsent(client({ data: null, error: { message: 'x' } }), 'u', 'dados_saude')).toBe(false);
});

it('só cobra o aceite dos termos com os textos prontos e nunca tranca o app por erro', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const none = client({ data: [], error: null });
  expect(await needsTermsAcceptance(none, 'u', false)).toBe(false);
  expect(await needsTermsAcceptance(none, 'u', true)).toBe(true);
  expect(await needsTermsAcceptance(client({ data: [{ id: '1' }], error: null }), 'u', true)).toBe(false);
  expect(await needsTermsAcceptance(client({ data: null, error: { message: 'x' } }), 'u', true)).toBe(false);
});

it('os textos só ficam prontos com todos os dados da empresa', () => {
  const full = { nome: 'A', documento: 'B', endereco: 'C', email: 'D' };
  expect(legalReady(full)).toBe(true);
  expect(legalReady({ ...full, email: null })).toBe(false);
});
