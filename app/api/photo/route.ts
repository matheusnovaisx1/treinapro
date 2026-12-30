import { randomUUID } from 'crypto';
import { NextResponse } from 'next/server';
import { isJpeg, PHOTO_BUCKET, PHOTO_MAX_BYTES, photoUrl } from '@/lib/photo';
import { isCrossOrigin } from '@/lib/same-origin';
import { createAdminClient, createClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';

// POST /api/photo (corpo: JPEG já cortado pelo app) e DELETE /api/photo
// A foto passa pelo servidor para o nome do arquivo ser sorteado, sem o id da conta.
export async function POST(request: Request) {
  const userId = await signedIn(request);
  if (userId instanceof NextResponse) return userId;

  if (Number(request.headers.get('content-length')) > PHOTO_MAX_BYTES) return fail('TOO_LARGE', 413);
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.length > PHOTO_MAX_BYTES) return fail('TOO_LARGE', 413);
  if (!isJpeg(bytes)) return fail('INVALID_IMAGE', 400);

  const admin = createAdminClient();
  const { data: profile, error: readError } = await admin.from('profiles').select('photo_name').eq('id', userId).single();
  if (readError) return fail('READ_FAILED', 500, readError);

  const name = `${randomUUID()}.jpg`;
  const { error: uploadError } = await admin.storage.from(PHOTO_BUCKET).upload(name, bytes, { contentType: 'image/jpeg' });
  if (uploadError) return fail('UPLOAD_FAILED', 500, uploadError);

  const { error } = await admin
    .from('profiles')
    .update({ photo_name: name, avatar_url: photoUrl(name) })
    .eq('id', userId);
  if (error) {
    await admin.storage.from(PHOTO_BUCKET).remove([name]);
    return fail('SAVE_FAILED', 500, error);
  }
  await removeFile(admin, profile.photo_name);
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const userId = await signedIn(request);
  if (userId instanceof NextResponse) return userId;

  const admin = createAdminClient();
  const { data: profile, error: readError } = await admin.from('profiles').select('photo_name').eq('id', userId).single();
  if (readError) return fail('READ_FAILED', 500, readError);

  // Desliga no rank primeiro: uma foto futura só aparece se a pessoa ligar de novo.
  const { error: hideError } = await admin
    .from('rank_participants')
    .update({ show_photo: false } as never)
    .eq('profile_id', userId);
  if (hideError) return fail('SAVE_FAILED', 500, hideError);
  const { error } = await admin.from('profiles').update({ photo_name: null, avatar_url: null }).eq('id', userId);
  if (error) return fail('SAVE_FAILED', 500, error);
  await removeFile(admin, profile.photo_name);
  return NextResponse.json({ ok: true });
}

async function signedIn(request: Request): Promise<string | NextResponse> {
  if (isCrossOrigin(request)) return fail('CROSS_ORIGIN', 403);
  const {
    data: { user },
  } = await createClient().auth.getUser();
  return user ? user.id : fail('UNAUTHENTICATED', 401);
}

/** A foto antiga já saiu da conta; se o arquivo ficar para trás, só registra. */
async function removeFile(admin: ReturnType<typeof createAdminClient>, name: string | null) {
  if (!name) return;
  const { error } = await admin.storage.from(PHOTO_BUCKET).remove([name]);
  if (error) console.error('Falha ao apagar a foto antiga:', error);
}

function fail(code: string, status: number, cause?: unknown) {
  if (cause) console.error(`Falha na foto (${code}):`, cause);
  return NextResponse.json({ error: code }, { status });
}
