import { PageHeader } from '@/components/nav/page-header';
import { createClient } from '@/lib/supabase/server';
import { Card, CardContent } from '@/components/ui/card';
import { PhotoSettings } from '@/components/photo-settings';
import { EditNameForm } from '@/components/edit-name-form';
import { AccountFriendsList, type AccountFriend } from '@/components/rank/account-friends-list';
import { season } from '@/lib/rank';

export default async function AlunoContaPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [{ data: profile }, { data: rank }, { data: photoHidden }, { data: friendRows }] = await Promise.all([
    supabase.from('profiles').select('full_name, avatar_url, photo_name').eq('id', user!.id).single(),
    supabase.from('rank_participants').select('show_photo').eq('profile_id', user!.id).maybeSingle(),
    supabase.rpc('photo_hidden_mine'),
    supabase.rpc('rank_account_friends', { p_season: season() }),
  ]);

  const friendsById = new Map<string, AccountFriend>();
  for (const row of friendRows ?? []) {
    const friend = friendsById.get(row.friendship_id) ?? {
      id: row.friendship_id,
      display_name: row.display_name,
      photo: row.photo,
      place: row.place,
      points: row.points,
      groups: [],
    };
    if (row.group_id && row.group_name && row.group_place !== null && row.group_points !== null) {
      friend.groups.push({
        id: row.group_id,
        name: row.group_name,
        place: row.group_place,
        points: row.group_points,
      });
    }
    friendsById.set(row.friendship_id, friend);
  }
  const friends = [...friendsById.values()];

  return (
    <div className="mx-auto max-w-md space-y-5">
      <PageHeader title="Meu perfil" back={{ href: '/aluno/mais', label: 'Perfil' }} />

      <Card>
        <CardContent className="space-y-5 p-5 text-sm">
          <PhotoSettings
            url={profile?.avatar_url ?? null}
            uploaded={!!profile?.photo_name}
            name={profile?.full_name ?? ''}
            shown={rank?.show_photo ?? null}
            hidden={!!photoHidden}
            showRankToggle={false}
          />
          <div className="border-t border-border pt-4">
            <EditNameForm userId={user!.id} name={profile?.full_name ?? ''} />
          </div>
        </CardContent>
      </Card>

      <AccountFriendsList friends={friends} />
    </div>
  );
}
