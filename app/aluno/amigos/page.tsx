import { GroupInbox } from '@/components/groups/group-inbox';
import { Trophy } from 'lucide-react';
import { AreaTabs } from '@/components/nav/area-tabs';
import { LinkCard } from '@/components/link-card';
import { FriendSearch } from '@/components/rank/friend-search';
import { FriendRequests, ManageFriendsDialog } from '@/components/rank/friends';
import { ProfileButton } from '@/components/rank/profile-dialog';
import { RankAvatar } from '@/components/rank/rank-avatar';
import { formatPoints, season, seasonLabel } from '@/lib/rank';
import { createClient } from '@/lib/supabase/server';

export default async function AmigosPage() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const current = season(0);
  const { data: me, error } = await supabase.from('rank_participants')
    .select('friend_alerts').eq('profile_id', user!.id).maybeSingle();
  if (error) throw error;

  if (!me) {
    return (
      <div className="space-y-5">
        <AreaTabs />
        <LinkCard href="/aluno/rank" icon={<Trophy />} title="Entrar no rank"
          text="Escolha seu apelido para buscar amigos e acompanhar os pontos de cada um." />
      </div>
    );
  }

  const [relations, board] = await Promise.all([
    supabase.rpc('rank_friends'),
    supabase.rpc('rank_friends_rows', { p_season: current }),
  ]);
  if (relations.error || board.error) throw relations.error ?? board.error;

  const requests = relations.data.filter(f => f.status === 'recebido');
  const managed = relations.data.filter(f => f.status !== 'recebido');
  const friends = board.data.filter(f => !f.is_me)
    .sort((a, b) => a.display_name.localeCompare(b.display_name, 'pt-BR'));

  return (
    <div className="space-y-5">
      <AreaTabs />
      <GroupInbox />
      <div className="rounded-3xl bg-card p-5">
        <FriendSearch key={JSON.stringify(relations.data)} />
      </div>
      <FriendRequests requests={requests} />
      <section className="rounded-3xl bg-card p-5">
        <div className="flex items-center gap-2">
          <h2 className="font-display text-xl font-bold">Meus amigos</h2>
          <span className="rounded-full bg-muted px-2 text-sm font-bold">{friends.length}</span>
        </div>
        <p className="mb-3 text-sm text-muted-foreground">Pontos acumulados em {seasonLabel(current)}</p>
        {friends.length ? (
          <ul className="divide-y divide-border">
            {friends.map(friend => (
              <li key={friend.profile_code}>
                <ProfileButton code={friend.profile_code} name={friend.display_name}
                  className="flex w-full items-center gap-3 rounded-xl py-3 text-left hover:bg-muted">
                  <RankAvatar name={friend.display_name} photo={friend.photo} className="h-10 w-10 bg-muted" />
                  <span className="min-w-0 flex-1 truncate font-bold">{friend.display_name}</span>
                  <span className="shrink-0 font-display font-extrabold tabular-nums">
                    {formatPoints(friend.points)} {friend.points === 1 ? 'ponto' : 'pontos'}
                  </span>
                </ProfileButton>
              </li>
            ))}
          </ul>
        ) : (
          <p className="py-4 text-sm">Quando alguém aceitar seu pedido ou você aceitar um convite, a amizade aparecerá aqui.</p>
        )}
        <ManageFriendsDialog friends={managed} alertsOn={me.friend_alerts} />
      </section>
      <LinkCard href="/aluno/rank?aba=amigos" icon={<Trophy />} tone="gold"
        title="Rank de amigos" text="Veja a classificação e desafie um amigo." />
    </div>
  );
}
