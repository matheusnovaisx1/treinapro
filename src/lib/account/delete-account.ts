import type Stripe from 'stripe';
import type { SupabaseClient } from '@supabase/supabase-js';

const BUCKETS = ['assessment-photos', 'avatars', 'brand-logos'];
const PAGE = 100;

export type DeleteStep = 'read' | 'list_files' | 'stripe' | 'remove_files' | 'delete_user';

export class DeleteAccountError extends Error {
  constructor(
    public step: DeleteStep,
    message: string
  ) {
    super(message);
  }
}

type FileRef = { bucket: string; path: string };

/** Lista todos os arquivos de uma pasta do Storage, inclusive em subpastas. */
async function listFiles(admin: SupabaseClient<any>, bucket: string, folder: string): Promise<FileRef[]> {
  const files: FileRef[] = [];
  for (let offset = 0; ; offset += PAGE) {
    const { data, error } = await admin.storage
      .from(bucket)
      .list(folder, { limit: PAGE, offset, sortBy: { column: 'name', order: 'asc' } });
    if (error) throw new DeleteAccountError('list_files', error.message);
    for (const item of data ?? []) {
      const path = `${folder}/${item.name}`;
      if (item.id) files.push({ bucket, path });
      else files.push(...(await listFiles(admin, bucket, path))); // id nulo = subpasta
    }
    if ((data?.length ?? 0) < PAGE) return files;
  }
}

/**
 * Fotos das avaliações dos alunos deste personal. As avaliações somem junto com a conta dele,
 * então as fotos ficariam sem dono. Só entram caminhos da pasta do próprio aluno e alunos
 * cujo perfil aponta para este personal.
 */
async function listStudentPhotos(admin: SupabaseClient<any>, userId: string): Promise<FileRef[]> {
  const files: FileRef[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await admin
      .from('students')
      .select('profile_id, profile:profiles!students_profile_id_fkey(personal_id), assessments(images)')
      .eq('personal_id', userId)
      .order('id')
      .range(from, from + PAGE - 1);
    if (error) throw new DeleteAccountError('list_files', error.message);
    for (const s of (data ?? []) as any[]) {
      if (s.profile?.personal_id !== userId) continue;
      for (const a of s.assessments ?? []) {
        for (const path of a.images ?? []) {
          if (path.startsWith(`${s.profile_id}/`) && !path.includes('..')) files.push({ bucket: 'assessment-photos', path });
        }
      }
    }
    if ((data?.length ?? 0) < PAGE) return files;
  }
}

async function cancelSubscriptions(
  stripe: Stripe,
  userId: string,
  profile: { stripe_customer_id: string | null; stripe_subscription_id: string | null }
) {
  const ids = new Set<string>();
  if (profile.stripe_subscription_id) ids.add(profile.stripe_subscription_id);
  try {
    if (profile.stripe_customer_id) {
      // status padrão: todas as que não foram canceladas. Pega também uma segunda assinatura esquecida.
      const list = await stripe.subscriptions.list({ customer: profile.stripe_customer_id, limit: 100 });
      list.data.filter((s) => s.metadata?.supabase_user_id === userId).forEach((s) => ids.add(s.id));
    }
    for (const id of ids) {
      try {
        await stripe.subscriptions.cancel(id);
      } catch (err: any) {
        if (err?.code !== 'resource_missing') throw err; // já cancelada: segue
      }
    }
  } catch (err: any) {
    throw new DeleteAccountError('stripe', String(err?.message ?? err));
  }
}

/**
 * Exclui a conta e os dados vinculados. O Supabase recusa excluir um usuário dono de arquivos,
 * por isso eles saem antes. Qualquer falha interrompe a exclusão, e repetir o pedido é seguro.
 * As leituras vêm primeiro, para uma falha simples não cancelar a assinatura à toa.
 */
export async function deleteAccount(admin: SupabaseClient<any>, stripe: Stripe, userId: string): Promise<void> {
  const { data: profile, error } = await admin
    .from('profiles')
    .select('stripe_customer_id, stripe_subscription_id')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw new DeleteAccountError('read', error.message);

  const files = await listStudentPhotos(admin, userId);
  for (const bucket of BUCKETS) files.push(...(await listFiles(admin, bucket, userId)));

  if (profile) await cancelSubscriptions(stripe, userId, profile);

  for (const bucket of BUCKETS) {
    const paths = Array.from(new Set(files.filter((f) => f.bucket === bucket).map((f) => f.path)));
    for (let i = 0; i < paths.length; i += PAGE) {
      const { error: removeError } = await admin.storage.from(bucket).remove(paths.slice(i, i + PAGE));
      if (removeError) throw new DeleteAccountError('remove_files', removeError.message);
    }
  }

  const { error: deleteError } = await admin.auth.admin.deleteUser(userId);
  if (deleteError) throw new DeleteAccountError('delete_user', deleteError.message);
}
