import { expect, it, vi } from 'vitest';
import { hasConsent } from './consents';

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
