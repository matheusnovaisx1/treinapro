import { NextResponse } from 'next/server';
import { z } from 'zod';
import { removePhoto } from '@/lib/account/remove-photo';
import { isCrossOrigin } from '@/lib/same-origin';
import { createAdminClient, createClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';

const Body = z.object({ photo: z.string().regex(/^[0-9a-f-]{36}\.jpg$/), action: z.enum(['keep', 'remove']) });

// POST /api/photo/review
// A dona do app mantém ou apaga uma foto denunciada.
export async function POST(request: Request) {
  if (isCrossOrigin(request)) return NextResponse.json({ error: 'CROSS_ORIGIN' }, { status: 403 });
  const { data: owner } = await createClient().rpc('is_app_owner');
  if (!owner) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });

  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: 'INVALID' }, { status: 400 });
  const { photo, action } = body.data;

  const admin = createAdminClient();
  if (action === 'keep') {
    const { error } = await admin.from('photo_reviews').upsert({ photo_name: photo });
    return error ? failed(error) : NextResponse.json({ ok: true });
  }

  const { data: profile, error } = await admin.from('profiles').select('id').eq('photo_name', photo).maybeSingle();
  if (error) return failed(error);
  // Sem perfil, a pessoa já trocou ou tirou a foto.
  const removeError = profile && (await removePhoto(admin, profile.id, photo));
  return removeError ? failed(removeError) : NextResponse.json({ ok: true });
}

function failed(cause: unknown) {
  console.error('Falha ao revisar a foto:', cause);
  return NextResponse.json({ error: 'REVIEW_FAILED' }, { status: 500 });
}
