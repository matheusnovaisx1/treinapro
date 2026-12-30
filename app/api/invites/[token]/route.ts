import { NextResponse } from 'next/server';
import { createAdminClient, createClient } from '@/lib/supabase/server';
import { getPlanTier } from '@/lib/plans';
import { getInviteViewer } from '@/lib/invite-viewer';

// GET /api/invites/[token]
// Verifica um convite pelo token, sem expor a tabela `invites` inteira ao
// público (ver nota de segurança em supabase/schema.sql). Devolve apenas o
// necessário para a tela de cadastro do aluno: se é válido, o nome do
// personal, o e-mail pré-preenchido (se houver) e em que tipo de conta a pessoa
// está agora.
export async function GET(request: Request, props: { params: Promise<{ token: string }> }) {
  const params = await props.params;
  const admin = createAdminClient();

  const { data: invite } = await admin
    .from('invites')
    .select('status, expires_at, email, personal_id, personal:profiles!invites_personal_id_fkey(full_name, plan)')
    .eq('token', params.token)
    .single();

  if (!invite || invite.status !== 'pending' || new Date(invite.expires_at) < new Date()) {
    return NextResponse.json({ valid: false });
  }

  // Confere a vaga antes do cadastro: depois, a conta já teria sido criada sem personal.
  const { studentLimit } = getPlanTier((invite.personal as any)?.plan ?? 'free');
  const { count } = await admin.from('students').select('id', { count: 'exact', head: true }).eq('personal_id', invite.personal_id);

  const { viewer } = await getInviteViewer(createClient(), invite.personal_id);

  return NextResponse.json({
    valid: true,
    viewer,
    full: studentLimit !== null && (count ?? 0) >= studentLimit,
    personalName: (invite.personal as any)?.full_name ?? null,
    email: invite.email ?? null,
  });
}
