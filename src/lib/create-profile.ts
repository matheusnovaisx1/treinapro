import type { SupabaseClient, User } from '@supabase/supabase-js';
import type { Database, UserRole } from '@/lib/supabase/database.types';

/** Primeira tela de cada tipo de conta recém-criada. */
const FIRST_SCREEN: Record<UserRole, string> = {
  personal: '/personal/dashboard',
  aluno: '/aluno/rotina',
};

// Cookies gravados pelos links /amigo e /grupo antes do cadastro.
const INVITE_SCREENS = [
  { cookie: 'tp_grupo', screen: '/aluno/grupos' },
  { cookie: 'tp_amigo', screen: '/aluno/rank?aba=amigos' },
];

/** Para onde levar a conta nova. Quem veio de um convite do rank vai direto a ele. */
export function firstScreen(role: UserRole, cookies = ''): string {
  if (role === 'aluno') {
    const invite = INVITE_SCREENS.find((i) => new RegExp(`(?:^|; )${i.cookie}=[^;]`).test(cookies));
    if (invite) return invite.screen;
  }
  return FIRST_SCREEN[role];
}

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
