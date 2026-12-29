import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';

// Troca o código (Google ou link de recuperação de senha) pela sessão.
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const recovery = searchParams.get('next') === '/nova-senha';

  if (code) {
    const supabase = createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error && data.user) {
      if (recovery) return NextResponse.redirect(`${origin}/nova-senha`);

      const { data: profile } = await supabase.from('profiles').select('role').eq('id', data.user.id).maybeSingle();

      // Primeira vez com o Google: a pessoa ainda precisa dizer se é personal ou
      // se quer treinar. Antes, todo mundo virava personal.
      if (!profile) return NextResponse.redirect(`${origin}/cadastro?completar=1`);

      return NextResponse.redirect(`${origin}/${profile.role === 'personal' ? 'personal' : 'aluno'}/dashboard`);
    }
  }

  return NextResponse.redirect(`${origin}/${recovery ? 'recuperar-senha' : 'login'}?erro=link`);
}
