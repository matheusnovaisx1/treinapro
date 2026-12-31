import { describe, expect, it, vi } from 'vitest';
import { deleteAccount } from './delete-account';

type Options = {
  files?: Record<string, string[]>; // bucket -> caminhos
  releaseError?: string;
  subs?: { id: string; metadata: Record<string, string> }[];
  cancelError?: unknown;
  removeError?: string;
  listError?: string;
  photo?: string;
};

function setup(o: Options = {}) {
  const calls: string[] = [];
  const files = o.files ?? {};
  const query = (result: unknown) => {
    const q: any = {};
    for (const m of ['select', 'eq', 'order']) q[m] = () => q;
    q.maybeSingle = async () => result;
    q.range = async () => result;
    return q;
  };
  const admin: any = {
    from: (table: string) =>
      table === 'profiles'
        ? query({ data: { stripe_customer_id: 'cus_1', stripe_subscription_id: 'sub_1', photo_name: o.photo ?? null }, error: null })
        : query({ data: [], error: null }),
    rpc: vi.fn(async () => ({ error: o.releaseError ? { message: o.releaseError } : null })),
    storage: {
      from: (bucket: string) => ({
        list: async (folder: string, { limit, offset }: { limit: number; offset: number }) => {
          if (o.listError) return { data: null, error: { message: o.listError } };
          const names = new Map<string, string | null>();
          for (const p of files[bucket] ?? []) {
            if (!p.startsWith(`${folder}/`)) continue;
            const [head, ...rest] = p.slice(folder.length + 1).split('/');
            names.set(head, rest.length ? null : p);
          }
          const all = Array.from(names, ([name, id]) => ({ name, id }));
          return { data: all.slice(offset, offset + limit), error: null };
        },
        remove: async (paths: string[]) => {
          if (o.removeError) return { error: { message: o.removeError } };
          calls.push(...paths.map((p) => `remove ${bucket}/${p}`));
          return { error: null };
        },
      }),
    },
    auth: { admin: { deleteUser: vi.fn(async (id: string) => (calls.push(`delete ${id}`), { error: null })) } },
  };
  const stripe: any = {
    subscriptions: {
      list: async () => ({ data: o.subs ?? [] }),
      cancel: async (id: string) => {
        if (o.cancelError) throw o.cancelError;
        calls.push(`cancel ${id}`);
      },
    },
  };
  return { admin, stripe, calls };
}

describe('deleteAccount', () => {
  it('apaga a foto da conta, que não fica na pasta da pessoa', async () => {
    const { admin, stripe, calls } = setup({ photo: 'sorteado.jpg' });
    await deleteAccount(admin, stripe, 'u1');
    expect(calls).toEqual(['cancel sub_1', 'remove profile-photos/sorteado.jpg', 'delete u1']);
  });

  it('remove arquivos de subpastas antes de excluir o usuário', async () => {
    const { admin, stripe, calls } = setup({
      files: { 'assessment-photos': ['u1/a1/x.jpg', 'u2/a1/y.jpg'], 'brand-logos': ['u1/logo.png'] },
    });
    await deleteAccount(admin, stripe, 'u1');
    expect(calls).toEqual([
      'cancel sub_1',
      'remove assessment-photos/u1/a1/x.jpg',
      'remove brand-logos/u1/logo.png',
      'delete u1',
    ]);
  });

  it('apaga os stories de grupo', async () => {
    const { admin, stripe, calls } = setup({ files: { 'rank-group-stories': ['u1/s.png', 'u2/s.png'] } });
    await deleteAccount(admin, stripe, 'u1');
    expect(calls).toEqual(['cancel sub_1', 'remove rank-group-stories/u1/s.png', 'delete u1']);
  });

  it('remove mais de uma página de arquivos', async () => {
    const paths = Array.from({ length: 250 }, (_, i) => `u1/f${i}.png`);
    const { admin, stripe, calls } = setup({ files: { 'brand-logos': paths } });
    await deleteAccount(admin, stripe, 'u1');
    expect(calls.filter((c) => c.startsWith('remove'))).toHaveLength(250);
  });

  it('solta os alunos antes de excluir o usuário', async () => {
    const { admin, stripe } = setup();
    await deleteAccount(admin, stripe, 'u1');
    expect(admin.rpc).toHaveBeenCalledWith('release_students', { p_personal: 'u1' });
    expect(admin.rpc.mock.invocationCallOrder[0]).toBeLessThan(admin.auth.admin.deleteUser.mock.invocationCallOrder[0]);
  });

  it('cancela também uma segunda assinatura do mesmo usuário, mas não a de outro', async () => {
    const { admin, stripe, calls } = setup({
      subs: [
        { id: 'sub_2', metadata: { supabase_user_id: 'u1' } },
        { id: 'sub_3', metadata: { supabase_user_id: 'outro' } },
      ],
    });
    await deleteAccount(admin, stripe, 'u1');
    expect(calls.filter((c) => c.startsWith('cancel'))).toEqual(['cancel sub_1', 'cancel sub_2']);
  });

  it('segue quando a assinatura já não existe na Stripe', async () => {
    const { admin, stripe, calls } = setup({ cancelError: { code: 'resource_missing' } });
    await deleteAccount(admin, stripe, 'u1');
    expect(calls).toEqual(['delete u1']);
  });

  it.each([
    ['stripe', { cancelError: new Error('fora do ar') }],
    ['list_files', { listError: 'fora do ar' }],
    ['release_students', { releaseError: 'fora do ar' }],
    ['remove_files', { removeError: 'fora do ar', files: { avatars: ['u1/a.png'] } }],
  ] as [string, Options][])('não exclui o usuário se falhar em %s', async (step, options) => {
    const { admin, stripe } = setup(options);
    await expect(deleteAccount(admin, stripe, 'u1')).rejects.toMatchObject({ step });
    expect(admin.auth.admin.deleteUser).not.toHaveBeenCalled();
  });

  it('não cancela a assinatura se a leitura dos arquivos falhar', async () => {
    const { admin, stripe, calls } = setup({ listError: 'fora do ar' });
    await expect(deleteAccount(admin, stripe, 'u1')).rejects.toThrow();
    expect(calls).toEqual([]);
  });
});
