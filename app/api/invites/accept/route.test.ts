import { beforeEach, expect, it, vi } from 'vitest';

const ME = '11111111-1111-4111-8111-111111111111';
const OTHER = '22222222-2222-4222-8222-222222222222';
const h = vi.hoisted(() => ({ session: null as null | { id: string }, account: {} as any, inserts: [] as string[], lookups: 0 }));

vi.mock('next/server', async (original) => ({ ...(await original<object>()), after: () => {} }));
vi.mock('@/lib/supabase/server', () => ({
  createClient: () => ({ auth: { getUser: async () => ({ data: { user: h.session } }) } }),
  createAdminClient: () => ({
    auth: { admin: { getUserById: async () => (h.lookups++, { data: { user: h.account }, error: null }) } },
    from: (table: string) => ({
      select: () => ({
        eq: () => ({ single: async () => ({ data: { id: 'i', personal_id: 'p', status: 'pending', reusable: true, expires_at: '2100-01-01' } }) }),
      }),
      insert: () => {
        h.inserts.push(table);
        return { error: null, select: () => ({ single: async () => ({ data: { id: 's' }, error: null }) }) };
      },
    }),
  }),
}));

import { POST } from './route';

const accept = (over = {}) =>
  POST(new Request('http://localhost', { method: 'POST', body: JSON.stringify({ token: 't', userId: ME, fullName: 'Ana', ...over }) }));

beforeEach(() => {
  h.session = null;
  h.inserts = [];
  h.lookups = 0;
  h.account = { email: 'ana@exemplo.com', created_at: new Date().toISOString(), email_confirmed_at: null };
});

it('aceita com a sessão da própria pessoa', async () => {
  h.session = { id: ME };
  h.account.email_confirmed_at = h.account.created_at;
  expect((await accept()).status).toBe(200);
  expect(h.inserts).toEqual(['profiles', 'students']);
});

it('aceita sem sessão a conta recém-criada que espera confirmar o e-mail', async () => {
  expect((await accept()).status).toBe(200);
});

it('recusa vincular a conta de outra pessoa', async () => {
  h.session = { id: OTHER };
  expect((await accept()).status).toBe(403);
  h.session = null;
  h.account.email_confirmed_at = h.account.created_at;
  expect((await accept()).status).toBe(403);
  h.account = { ...h.account, email_confirmed_at: null, created_at: '2020-01-01T00:00:00Z' };
  expect((await accept()).status).toBe(403);
  expect(h.inserts).toEqual([]);
});

it('recusa id malformado antes de consultar o Auth', async () => {
  expect((await accept({ userId: '../../x' })).status).toBe(400);
  expect(h.lookups).toBe(0);
});
