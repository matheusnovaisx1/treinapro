import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { InviteToGroupButton, ManageGroupDialog } from '@/components/groups/group-actions';
import { GroupGoalCard } from '@/components/groups/group-goal-card';
import { RankList } from '@/components/rank/rank-list';
import { Card, CardContent } from '@/components/ui/card';
import { GROUP_KINDS } from '@/lib/groups';
import { formatPoints } from '@/lib/rank';
import { createClient } from '@/lib/supabase/server';
import { cn, currentWeek, plural } from '@/lib/utils';

export default async function GroupPage(props: { params: Promise<{ id: string }>; searchParams: Promise<{ rank?: string }> }) {
  const { id } = await props.params;
  const isMonth = (await props.searchParams).rank === 'mes';
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();

  const supabase = createClient();
  const [{ data: groups, error }, { data: members }, { data: rows }, { data: lastWeek }, { data: code }] = await Promise.all([
    supabase.rpc('rank_groups_mine'),
    supabase.rpc('rank_group_members_list', { p_group: id }),
    supabase.rpc('rank_group_rows', { p_group: id, p_month: isMonth }),
    supabase.rpc('rank_group_last_week', { p_group: id }),
    supabase.rpc('rank_group_code', { p_group: id }),
  ]);
  if (error) throw new Error(error.message);

  const group = groups.find((g) => g.id === id);
  if (!group) notFound(); // não existe ou a pessoa não está nele

  const last = lastWeek?.[0];
  const alone = group.members === 1;

  return (
    <div className="space-y-5">
      <div>
        <Link href="/aluno/grupos" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-muted-foreground">
          <ArrowLeft className="h-4 w-4" /> Grupos
        </Link>
        <h1 className="break-words font-display text-3xl font-extrabold leading-tight">
          <span aria-hidden>{GROUP_KINDS[group.kind].emoji}</span> {group.name}
        </h1>
        <p className="text-muted-foreground">
          {plural(group.members, 'pessoa')} · {plural(group.goal_days, 'treino')} por pessoa na semana
        </p>
      </div>

      <GroupGoalCard group={group} members={members ?? []} week={currentWeek([]).days[0].date} />

      {code && (
        <div className="space-y-2">
          {alone && <p className="text-center text-sm font-bold">Só falta a galera! Mande o convite para quem treina com você.</p>}
          <InviteToGroupButton group={group} code={code} />
        </div>
      )}

      <Card>
        <CardContent className="space-y-4 p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-xl font-extrabold">Rank do grupo</h2>
            <nav className="inline-flex rounded-full bg-muted p-1 text-sm" aria-label="Período do rank">
              {[
                { label: 'Semana', href: `/aluno/grupos/${id}`, active: !isMonth },
                { label: 'Mês', href: `/aluno/grupos/${id}?rank=mes`, active: isMonth },
              ].map((i) => (
                <Link
                  key={i.label}
                  href={i.href}
                  scroll={false}
                  aria-current={i.active ? 'page' : undefined}
                  className={cn('rounded-full px-4 py-2 font-bold', i.active ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground')}
                >
                  {i.label}
                </Link>
              ))}
            </nav>
          </div>
          <RankList key={String(isMonth)} rows={rows ?? []} emptyText="Ninguém pontuou ainda." />
        </CardContent>
      </Card>

      {last && (
        <Card>
          <CardContent className="p-4 sm:p-6">
            <h2 className="font-bold">{last.team_days >= last.team_goal ? '🎉 Semana passada: meta batida' : 'Semana passada: a meta não veio. Hora da revanche!'}</h2>
            <p className="text-sm text-muted-foreground">
              O grupo fez {last.team_days} de {plural(last.team_goal, 'treino')}.
              {last.best_name && last.best_points !== null && ` Destaque: ${last.best_name}, com ${formatPoints(last.best_points)} pontos.`}
            </p>
          </CardContent>
        </Card>
      )}

      <ManageGroupDialog group={group} members={members ?? []} />
    </div>
  );
}
