import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { safePath } from '@/lib/safe-path';

// Troca o código (Google ou link de recuperação de senha) pela sessão.
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const next = safePath(searchParams.get('next'));
  const recovery = next === '/nova-senha';

  if (code) {
    const supabase = createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error && data.user) {
      // A tela do convite sabe tratar qualquer conta, inclusive a recém-criada.
      if (recovery || next?.startsWith('/convite/')) return NextResponse.redirect(`${origin}${next}`);

      const { data: profile } = await supabase.from('profiles').select('role').eq('id', data.user.id).maybeSingle();

      // Primeira vez com o Google: a pessoa ainda precisa dizer se é personal ou
      // se quer treinar. Antes, todo mundo virava personal.
      if (!profile) return NextResponse.redirect(`${origin}/cadastro?completar=1`);

      return NextResponse.redirect(`${origin}/${profile.role === 'personal' ? 'personal' : 'aluno'}/dashboard`);
    }
  }

  return NextResponse.redirect(`${origin}/${recovery ? 'recuperar-senha' : 'login'}?erro=link`);
}
