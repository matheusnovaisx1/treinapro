import { PHOTO_BUCKET } from '@/lib/photo';
import type { createAdminClient } from '@/lib/supabase/server';

type Admin = ReturnType<typeof createAdminClient>;

/** Tira a foto da conta e apaga o arquivo. Devolve o erro, se a conta não pôde ser mudada. */
export async function removePhoto(admin: Admin, userId: string, name: string | null) {
  // Desliga no rank primeiro: uma foto futura só aparece se a pessoa ligar de novo.
  const { error: hideError } = await admin
    .from('rank_participants')
    .update({ show_photo: false } as never)
    .eq('profile_id', userId);
  if (hideError) return hideError;
  const { error } = await admin.from('profiles').update({ photo_name: null, avatar_url: null }).eq('id', userId);
  if (error) return error;
  await removePhotoFile(admin, name);
  return null;
}

/** A foto já saiu da conta; se o arquivo ficar para trás, só registra. */
export async function removePhotoFile(admin: Admin, name: string | null) {
  if (!name) return;
  const { error } = await admin.storage.from(PHOTO_BUCKET).remove([name]);
  if (error) console.error('Falha ao apagar a foto antiga:', error);
}
