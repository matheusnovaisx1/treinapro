import { NextResponse } from 'next/server';
import { createAdminClient, createClient } from '@/lib/supabase/server';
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
    .select('status, expires_at, email, personal_id, personal:profiles!invites_personal_id_fkey(full_name)')
    .eq('token', params.token)
    .single();

  if (!invite || invite.status !== 'pending' || new Date(invite.expires_at) < new Date()) {
    return NextResponse.json({ valid: false });
  }

  const { viewer } = await getInviteViewer(createClient(), invite.personal_id);

  return NextResponse.json({
    valid: true,
    viewer,
    personalName: (invite.personal as any)?.full_name ?? null,
    email: invite.email ?? null,
  });
}
