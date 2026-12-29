import type { SupabaseClient, User } from '@supabase/supabase-js';
import type { Database, UserRole } from '@/lib/supabase/database.types';

/** Primeira tela de cada tipo de conta recém-criada. */
export const FIRST_SCREEN: Record<UserRole, string> = {
  personal: '/personal/dashboard',
  aluno: '/aluno/rotina',
};

/**
 * Cria o perfil do usuário logado. Precisa de sessão ativa (a RLS exige
 * auth.uid() = id), por isso roda no cadastro ou no primeiro login.
 */
export async function createOwnProfile(
  supabase: SupabaseClient<Database>,
  user: User,
  role: UserRole,
  fullName?: string | null
) {
  const meta = user.user_metadata as { full_name?: string; name?: string; avatar_url?: string };
  const { error } = await supabase.from('profiles').insert({
    id: user.id,
    role,
    full_name: fullName ?? meta.full_name ?? meta.name ?? null,
    email: user.email!,
    avatar_url: meta.avatar_url ?? null,
    plan: 'free',
  });
  return { error };
}
