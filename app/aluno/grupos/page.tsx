import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { CreateGroupButton } from '@/components/groups/group-form';
import { GroupInviteCard } from '@/components/groups/group-invite-card';
import { GroupList } from '@/components/groups/group-list';
import { RememberFriendCode } from '@/components/rank/remember-friend-code';
import { JoinDialog } from '@/components/rank/rank-dialogs';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { DumbbellMascot } from '@/components/ui/mascot';
import { GROUP_COOKIE } from '@/lib/groups';
import { isFriendCode } from '@/lib/rank';
import { createClient } from '@/lib/supabase/server';

export default async function GroupsPage(props: { searchParams: Promise<{ convite?: string }> }) {
  const { convite } = await props.searchParams;
  const code = [convite, (await cookies()).get(GROUP_COOKIE)?.value].find(isFriendCode);

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [{ data: groups, error }, { data: previews }, { data: me }, { data: regions }, { data: profile }] = await Promise.all([
    supabase.rpc('rank_groups_mine'),
    code ? supabase.rpc('rank_group_preview', { p_code: code }) : { data: null },
    supabase.from('rank_participants').select('profile_id').eq('profile_id', user!.id).maybeSingle(),
    supabase.from('rank_regions').select('id, name').order('name'),
    supabase.from('profiles').select('full_name').eq('id', user!.id).single(),
  ]);

  const preview = previews?.[0];
  // Quem já está no grupo e abriu o link vai direto para ele.
  if (convite && preview?.id) redirect(`/aluno/grupos/${preview.id}`);

  if (error) {
    return (
      <Card>
        <CardContent className="py-14 text-center text-sm text-muted-foreground">
          Os grupos estão indisponíveis no momento. Tente de novo mais tarde.
        </CardContent>
      </Card>
    );
  }

  const suggestedName = profile?.full_name?.split(' ')[0] ?? '';

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-3xl font-extrabold">Grupos</h1>
        <p className="text-muted-foreground">Uma meta por semana e um rank só da sua turma.</p>
      </div>

      {/* Quem já estava logado não passou pela página do convite: guarda aqui, para ele não sumir se a pessoa sair. */}
      {convite && preview && !preview.id && <RememberFriendCode code={code!} cookie={GROUP_COOKIE} />}
      {preview && !preview.id && (
        <GroupInviteCard invite={{ ...preview, code: code! }} joined={!!me} regions={regions ?? []} suggestedName={suggestedName} />
      )}
      {convite && previews && !preview && (
        <p className="rounded-md bg-muted px-4 py-3 text-sm font-bold">Este convite não vale mais. Peça um link novo a quem chamou você.</p>
      )}

      {groups.length ? (
        <>
          <GroupList groups={groups} />
          <CreateGroupButton variant="secondary" />
        </>
      ) : (
        <EmptyState
          illustration={<DumbbellMascot />}
          title="Treinar junto é mais fácil"
          description="Crie um grupo da academia, do trabalho ou da família e chame a galera pelo link."
        >
          {me ? (
            <div className="w-full max-w-xs">
              <CreateGroupButton />
            </div>
          ) : (
            !preview && (
              <>
                <p className="max-w-xs text-sm text-muted-foreground">Os grupos usam os pontos do rank. Entre nele para começar.</p>
                <JoinDialog regions={regions ?? []} suggestedName={suggestedName} />
              </>
            )
          )}
        </EmptyState>
      )}
    </div>
  );
}
