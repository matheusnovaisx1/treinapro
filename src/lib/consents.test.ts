import { describe, expect, it, vi } from 'vitest';
import { hasConsent, needsTermsAcceptance } from './consents';

function client(result: { data: unknown[] | null; error: { message: string } | null }): any {
  const q: any = { limit: async () => result };
  for (const m of ['select', 'eq', 'is']) q[m] = () => q;
  return { from: vi.fn(() => q) };
}
const found = { data: [{ id: '1' }], error: null };
const none = { data: [], error: null };
const failed = { data: null, error: { message: 'x' } };

describe('consentimentos', () => {
  it('exige consentimento de saúde quando não há registro ou a consulta falha', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await hasConsent(client(found), 'u', 'dados_saude')).toBe(true);
    expect(await hasConsent(client(none), 'u', 'dados_saude')).toBe(false);
    expect(await hasConsent(client(failed), 'u', 'dados_saude')).toBe(false);
  });

  it('não pede aceite enquanto os termos são rascunho', async () => {
    const c = client(none);
    expect(await needsTermsAcceptance(c, 'u', false)).toBe(false);
    expect(c.from).not.toHaveBeenCalled();
  });

  it('pede aceite dos termos revisados, mas não tranca o app se a consulta falhar', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await needsTermsAcceptance(client(none), 'u', true)).toBe(true);
    expect(await needsTermsAcceptance(client(found), 'u', true)).toBe(false);
    expect(await needsTermsAcceptance(client(failed), 'u', true)).toBe(false);
  });
});
