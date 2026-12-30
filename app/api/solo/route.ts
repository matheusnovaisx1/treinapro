import { NextResponse } from 'next/server';
import { createClient, createAdminClient } from '@/lib/supabase/server';

// POST /api/solo
// Prepara a conta de quem treina sem personal: cria o vínculo em `students` com a
// própria pessoa nos dois lados, para treinos, histórico e conquistas funcionarem
// como os de qualquer aluno. Pode ser chamada mais de uma vez.
// O id vem sempre da sessão, nunca do corpo da requisição.
export async function POST() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'UNAUTHENTICATED' }, { status: 401 });

  const { data: profile } = await supabase.from('profiles').select('role, personal_id').eq('id', user.id).single();
  if (!profile || profile.role !== 'aluno' || profile.personal_id) {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const admin = createAdminClient();
  const findOwn = () =>
    admin.from('students').select('id').eq('personal_id', user.id).eq('profile_id', user.id).maybeSingle();

  const { data: existing } = await findOwn();
  if (existing) return NextResponse.json({ studentId: existing.id });

  const { data: created, error } = await admin
    .from('students')
    .insert({ personal_id: user.id, profile_id: user.id })
    .select('id')
    .single();
  if (created) return NextResponse.json({ studentId: created.id });

  // Duas chamadas ao mesmo tempo: a outra já criou o vínculo.
  const { data: raced } = await findOwn();
  if (raced) return NextResponse.json({ studentId: raced.id });

  console.error('Falha ao preparar conta sem personal:', error);
  return NextResponse.json({ error: 'CREATE_FAILED' }, { status: 500 });
}
