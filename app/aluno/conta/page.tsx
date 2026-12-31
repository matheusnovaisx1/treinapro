import { PageHeader } from '@/components/nav/page-header';
import { createClient } from '@/lib/supabase/server';
import { Card, CardContent } from '@/components/ui/card';
import { PhotoSettings } from '@/components/photo-settings';
import { EditNameForm } from '@/components/edit-name-form';
import { AccountFriendsList } from '@/components/rank/account-friends-list';

export default async function AlunoContaPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [{ data: profile }, { data: rank }, { data: photoHidden }, { data: relations }] = await Promise.all([
    supabase.from('profiles').select('full_name, avatar_url, photo_name').eq('id', user!.id).single(),
    supabase.from('rank_participants').select('show_photo').eq('profile_id', user!.id).maybeSingle(),
    supabase.rpc('photo_hidden_mine'),
    supabase.rpc('rank_friends'),
  ]);
  const friends = (relations ?? [])
    .filter((friend) => friend.status === 'amigos')
    .map((friend) => ({ id: friend.id, display_name: friend.display_name }));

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
