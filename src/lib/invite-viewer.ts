import type { createClient } from '@/lib/supabase/server';

/**
 * Quem está com o convite aberto:
 *  - visitante: sem login
 *  - livre: treina sem personal (ou acabou de entrar com o Google) e pode aceitar
 *  - ja-aluno: já treina com o personal do convite
 *  - outro-personal: já treina com outro personal
 *  - personal: está numa conta de personal
 */
export type InviteViewer = 'visitante' | 'livre' | 'ja-aluno' | 'outro-personal' | 'personal';

export async function getInviteViewer(supabase: ReturnType<typeof createClient>, personalId: string) {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { user: null, profile: null, viewer: 'visitante' as InviteViewer };

  const { data: profile, error } = await supabase
    .from('profiles')
    .select('role, personal_id, full_name')
    .eq('id', user.id)
    .maybeSingle();
  if (error) throw error;

  let viewer: InviteViewer = 'livre';
  if (profile?.role === 'personal') viewer = 'personal';
  else if (profile?.personal_id) viewer = profile.personal_id === personalId ? 'ja-aluno' : 'outro-personal';
  return { user, profile, viewer };
}
