import Link from 'next/link';
import { redirect } from 'next/navigation';
import { UserRound } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { AlunoSidebar } from '@/components/aluno/sidebar';
import { TermsGate } from '@/components/legal/terms-gate';
import { needsTermsAcceptance } from '@/lib/consents';
import { hexToHslString } from '@/lib/utils';

export default async function AlunoLayout({ children }: { children: React.ReactNode }) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect('/login');

  const { data: profile } = await supabase.from('profiles').select('role, personal_id').eq('id', user.id).single();
  if (!profile) redirect('/login');
  if (profile.role !== 'aluno') redirect('/personal/dashboard');

  if (await needsTermsAcceptance(supabase, user.id)) return <TermsGate />;

  const { data: personal } = profile.personal_id
    ? await supabase.from('profiles').select('brand_color, brand_logo_url, full_name').eq('id', profile.personal_id).single()
    : { data: null };

  const accentHsl = personal?.brand_color ? hexToHslString(personal.brand_color) : null;

  return (
    <div className="flex min-h-screen bg-secondary/40" style={accentHsl ? ({ '--accent': accentHsl, '--ring': accentHsl } as React.CSSProperties) : undefined}>
      <AlunoSidebar brandLogoUrl={personal?.brand_logo_url} brandName={personal?.full_name} />
      <div className="flex-1 overflow-y-auto pb-[calc(5.5rem+env(safe-area-inset-bottom))] sm:pb-0">
        <main className="container max-w-3xl py-8">
          {/* No celular a barra inferior não tem espaço para "Conta". */}
          <Link
            href="/aluno/conta"
            className="mb-4 ml-auto flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground sm:hidden"
          >
            <UserRound className="h-4 w-4" /> Minha conta
          </Link>
          {children}
        </main>
      </div>
    </div>
  );
}
