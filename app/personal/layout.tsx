import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { AppScroll } from '@/components/app-scroll';
import { TermsGate } from '@/components/legal/terms-gate';
import { needsTermsAcceptance } from '@/lib/consents';
import { UsagePing } from '@/components/usage-ping';
import { AppNav } from '@/components/nav/app-nav';
import { WhoProvider } from '@/components/nav/who';

export default async function PersonalLayout({ children }: { children: React.ReactNode }) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect('/login');

  const { data: profile } = await supabase.from('profiles').select('role, avatar_url, full_name').eq('id', user.id).single();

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
    <WhoProvider who="personal">
      <div className="tp-shell flex min-h-screen bg-background">
        <UsagePing userId={user.id} />
        <AppNav key={user.id} userId={user.id} avatar={profile.avatar_url} name={profile.full_name} unread={unreadCount ?? 0} />
        <AppScroll className="tp-scroll min-w-0 flex-1 overflow-y-auto pb-[calc(5.5rem+env(safe-area-inset-bottom))] lg:pb-0">
          <main className="container max-w-5xl py-5 lg:py-8">{children}</main>
        </AppScroll>
      </div>
    </WhoProvider>
  );
}
