import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { HealthAutoSync } from '@/components/rank/health-sync';
import { UsagePing } from '@/components/usage-ping';
import { AppScroll } from '@/components/app-scroll';
import { AlunoSidebar } from '@/components/aluno/sidebar';
import { hasPremiumFeatures } from '@/lib/plans';
import { brandThemeVars } from '@/lib/utils';

export default async function AlunoLayout({ children }: { children: React.ReactNode }) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect('/login');

  const { data: profile } = await supabase.from('profiles').select('role, personal_id').eq('id', user.id).single();
  if (!profile) redirect('/login');
  if (profile.role !== 'aluno') redirect('/personal/dashboard');

  const { data: personal } = profile.personal_id
    ? await supabase.from('profiles').select('plan, brand_color, brand_logo_url, full_name').eq('id', profile.personal_id).single()
    : { data: null };

  // A marca salva continua no banco; ela só aparece enquanto o personal for Premium.
  const brand = hasPremiumFeatures(personal?.plan) ? personal : null;

  return (
    <div className="tp-shell flex min-h-screen bg-background" style={brandThemeVars(brand?.brand_color) as React.CSSProperties | undefined}>
      <HealthAutoSync userId={user.id} />
      <UsagePing userId={user.id} />
      <AlunoSidebar solo={!profile.personal_id} brandLogoUrl={brand?.brand_logo_url} brandName={personal?.full_name} />
      <AppScroll className="tp-scroll flex-1 overflow-y-auto pb-[calc(5.5rem+env(safe-area-inset-bottom))] sm:pb-0">
        <main className="container max-w-3xl py-6 sm:py-8">{children}</main>
      </AppScroll>
    </div>
  );
}
