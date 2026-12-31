import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { TermsGate } from '@/components/legal/terms-gate';
import { needsTermsAcceptance } from '@/lib/consents';
import { HealthAutoSync, HealthWelcome } from '@/components/rank/health-sync';
import { UsagePing } from '@/components/usage-ping';
import { AppScroll } from '@/components/app-scroll';
import { AppNav } from '@/components/nav/app-nav';
import { WhoProvider } from '@/components/nav/who';
import { hasPremiumFeatures } from '@/lib/plans';
import { brandThemeVars } from '@/lib/utils';

export default async function AlunoLayout({ children }: { children: React.ReactNode }) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect('/login');

  const { data: profile } = await supabase.from('profiles').select('role, personal_id, avatar_url, full_name').eq('id', user.id).single();
  if (!profile) redirect('/login');
  if (profile.role !== 'aluno') redirect('/personal/dashboard');

  if (await needsTermsAcceptance(supabase, user.id)) return <TermsGate />;

  const [{ data: rank, error: rankError }, { data: personal }, { count: unread }] = await Promise.all([
    supabase.from('rank_participants').select('health_consent_at').eq('profile_id', user.id).maybeSingle(),
    profile.personal_id
      ? supabase.from('profiles').select('plan, brand_color, brand_logo_url, full_name').eq('id', profile.personal_id).single()
      : { data: null },
    profile.personal_id
      ? supabase
          .from('messages')
          .select('id', { count: 'exact', head: true })
          .eq('receiver_id', user.id)
          .eq('sender_id', profile.personal_id)
          .is('read_at', null)
      : { count: 0 },
  ]);

  // A marca salva continua no banco; ela só aparece enquanto o personal for Premium.
  const brand = hasPremiumFeatures(personal?.plan) ? personal : null;

  return (
    <WhoProvider who={profile.personal_id ? 'aluno' : 'solo'}>
      <div className="tp-shell flex min-h-screen bg-background" style={brandThemeVars(brand?.brand_color) as React.CSSProperties | undefined}>
        <HealthAutoSync userId={user.id} joined={!!rank} consented={!!rank?.health_consent_at} />
        {!rankError && <HealthWelcome userId={user.id} joined={!!rank} consented={!!rank?.health_consent_at} />}
        <UsagePing userId={user.id} />
        <AppNav key={user.id} userId={user.id} avatar={profile.avatar_url} name={profile.full_name} brandLogoUrl={brand?.brand_logo_url} brandName={personal?.full_name} unread={unread ?? 0} />
        <AppScroll className="tp-scroll min-w-0 flex-1 overflow-y-auto pb-[calc(5.5rem+env(safe-area-inset-bottom))] lg:pb-0">
          <main className="container max-w-3xl py-5 lg:py-8">{children}</main>
        </AppScroll>
      </div>
    </WhoProvider>
  );
}
