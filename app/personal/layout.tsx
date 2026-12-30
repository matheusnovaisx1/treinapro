import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { AppScroll } from '@/components/app-scroll';
import { TermsGate } from '@/components/legal/terms-gate';
import { needsTermsAcceptance } from '@/lib/consents';
import { UsagePing } from '@/components/usage-ping';
import { PersonalSidebar } from '@/components/personal/sidebar';

export default async function PersonalLayout({ children }: { children: React.ReactNode }) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect('/login');

  const { data: profile } = await supabase.from('profiles').select('role, plan').eq('id', user.id).single();

  if (!profile) redirect('/login');
  if (profile.role !== 'personal') redirect('/aluno/dashboard');

  if (await needsTermsAcceptance(supabase, user.id)) return <TermsGate />;

  // Total de mensagens não lidas recebidas pelo personal (badge do menu Chat).
  const { count: unreadCount } = await supabase
    .from('messages')
    .select('id', { count: 'exact', head: true })
    .eq('receiver_id', user.id)
    .is('read_at', null);

  return (
    <div className="tp-shell flex min-h-screen flex-col bg-background lg:flex-row">
      <UsagePing userId={user.id} />
      <PersonalSidebar plan={profile.plan} unreadCount={unreadCount ?? 0} />
      <AppScroll className="tp-scroll min-w-0 flex-1 overflow-y-auto">
        <main className="container max-w-6xl py-6 sm:py-8">{children}</main>
      </AppScroll>
    </div>
  );
}
