import { GroupInbox } from '@/components/groups/group-inbox';
import { AreaTabs } from '@/components/nav/area-tabs';
import { CheersReceived, FriendWorkouts } from '@/components/rank/cheers';
import { FriendSearch } from '@/components/rank/friend-search';
import { ChallengeFriendsButton, FriendRequests, ManageFriendsDialog, NoFriendsYet } from '@/components/rank/friends';
import { JoinDialog } from '@/components/rank/rank-dialogs';
import { ReferralCard } from '@/components/rank/referral-card';
import { RankList } from '@/components/rank/rank-list';
import { MonthSwitch } from '@/components/rank/rank-tabs';
import { EmptyState } from '@/components/ui/empty-state';
import { DumbbellMascot } from '@/components/ui/mascot';
import { season, seasonLabel } from '@/lib/rank';
import { createClient } from '@/lib/supabase/server';

export default async function AmigosPage(props: { searchParams: Promise<{ mes?: string }> }) {
  const isPast = (await props.searchParams).mes === 'anterior';
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const current = season(isPast ? -1 : 0);
  const { data: me, error } = await supabase.from('rank_participants')
    .select('friend_alerts, cheer_alerts').eq('profile_id', user!.id).maybeSingle();
  if (error) throw error;

  if (!me) {
    const [{ data: regions }, { data: profile }] = await Promise.all([
      supabase.from('rank_regions').select('id, name').order('name'),
      supabase.from('profiles').select('full_name').eq('id', user!.id).single(),
    ]);
    return (
      <div className="space-y-5">
        <AreaTabs />
        <EmptyState
          illustration={<DumbbellMascot />}
          title="Dispute com seus amigos"
          description="Vejam quem treina mais no mês. Para começar, entre no rank e escolha seu apelido. É de graça."
        >
          <JoinDialog regions={regions ?? []} suggestedName={profile?.full_name?.split(' ')[0] ?? ''} />
        </EmptyState>
      </div>
    );
  }

  const [relations, board, { data: code }, { data: inDf }, { data: referrals }, { data: medalOfMonth }, { data: recent }, { data: cheers }] = await Promise.all([
    supabase.rpc('rank_friends'),
    supabase.rpc('rank_friends_rows', { p_season: current }),
    supabase.rpc('rank_friend_code', {}),
    // O texto do desafio fala da posição no DF, não entre amigos.
    supabase.rpc('rank_board_rows', { p_season: current }).eq('is_me', true).maybeSingle(),
    supabase.rpc('referral_mine').maybeSingle(),
    supabase.from('rank_medals').select('id').eq('profile_id', user!.id).eq('kind', 'indicacao').eq('season', season()).maybeSingle(),
    supabase.rpc('rank_friends_recent'),
    supabase.rpc('rank_cheers_mine'),
  ]);
  if (relations.error || board.error) throw relations.error ?? board.error;

  const requests = relations.data.filter(f => f.status === 'recebido');
  const managed = relations.data.filter(f => f.status !== 'recebido');
  const hasFriends = managed.some(f => f.status === 'amigos');

  return (
    <div className="space-y-5">
      <AreaTabs />
      <GroupInbox />
      <FriendRequests requests={requests} />
      <CheersReceived cheers={cheers ?? []} />
      {hasFriends && recent && <FriendWorkouts workouts={recent} />}
      <section className="space-y-4 rounded-3xl bg-card p-5">
        <div>
          <h2 className="font-display text-xl font-extrabold">Você e seus amigos</h2>
          <p className="text-sm text-muted-foreground">Pontos de {seasonLabel(current)}. Só aparece quem aceitou o convite, e vocês veem o dia e os minutos do treino um do outro.</p>
        </div>
        {hasFriends && <MonthSwitch isPast={isPast} />}
        {hasFriends ? <RankList key={current} rows={board.data} emptyText="Ninguém pontuou neste mês." /> : <NoFriendsYet />}
        {code && <ChallengeFriendsButton code={code} mine={isPast ? undefined : inDf ?? undefined} />}
        <ManageFriendsDialog friends={managed} alertsOn={me.friend_alerts} cheersOn={me.cheer_alerts} />
      </section>
      {code && referrals && <ReferralCard code={code} referrals={referrals} season={season()} hasMedal={!!medalOfMonth} />}
      <div className="rounded-3xl bg-card p-5">
        <FriendSearch key={JSON.stringify(relations.data)} />
      </div>
    </div>
  );
}
