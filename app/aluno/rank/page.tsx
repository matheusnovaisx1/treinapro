import Link from 'next/link';
import { cookies } from 'next/headers';
import { Share2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { Card, CardContent } from '@/components/ui/card';
import { DumbbellMascot } from '@/components/ui/mascot';
import { HealthConnect } from '@/components/rank/health-sync';
import { DuelCard } from '@/components/rank/duel-card';
import { OvertakenCard } from '@/components/rank/overtaken-card';
import { RegionHeatMap } from '@/components/rank/heat-map';
import {
  ChallengeFriendsButton,
  FriendInviteCard,
  NoFriendsYet,
} from '@/components/rank/friends';
import { CreateGroupButton } from '@/components/groups/group-form';
import { GroupList } from '@/components/groups/group-list';
import { ManualEntryCard } from '@/components/rank/manual-entry';
import { MedalGrid } from '@/components/rank/medal-grid';
import { EditDialog, InviteButton, JoinDialog, RulesDialog } from '@/components/rank/rank-dialogs';
import { PersonalBoard } from '@/components/rank/personal-board';
import { MyPersonalCard } from '@/components/rank/my-personal-card';
import { ProfileNotice } from '@/components/rank/profile-notice';
import { RankList } from '@/components/rank/rank-list';
import { ShareCardDialog } from '@/components/rank/share-card';
import { MonthSwitch, RankTabs } from '@/components/rank/rank-tabs';
import {
  daysLeftInSeason,
  formatPoints,
  FRIEND_COOKIE,
  isFriendCode,
  joinedBeforeProfile,
  lastDays,
  PRIZE_ENABLED,
  RANK_RULES,
  rankMessage,
  season,
  seasonLabel,
  type RegionRow,
} from '@/lib/rank';
import { positionCard } from '@/lib/rank-card';
import { cn } from '@/lib/utils';

export default async function RankPage(props: { searchParams: Promise<{ mes?: string; amigo?: string }> }) {
  const searchParams = await props.searchParams;
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isPast = searchParams.mes === 'anterior';
  const current = season(isPast ? -1 : 0);

  const days = lastDays();

  const inviteCode = [searchParams.amigo, (await cookies()).get(FRIEND_COOKIE)?.value].find(isFriendCode);

  const [{ data: regions, error }, { data: me }, { data: profile }, { data: board }, { data: df }, { data: medals }, { data: prize }, { data: warm }, { data: friendRows }, { data: invites }, { data: manualOpen }, { data: manualEntries }, { data: personals }, { data: myPersonal }, { data: photoHidden }] =
    await Promise.all([
      supabase.from('rank_regions').select('id, name').order('name'),
      supabase.from('rank_participants').select('region_id, display_name, health_consent_at, consent_at, show_photo').eq('profile_id', user!.id).maybeSingle(),
      supabase.from('profiles').select('full_name, avatar_url, photo_name').eq('id', user!.id).single(),
      supabase.rpc('rank_region_board', { p_season: current }),
      supabase.rpc('rank_board_rows', { p_season: current }),
      supabase.from('rank_medals').select('id, season, kind, place').eq('profile_id', user!.id).order('season', { ascending: false }),
      PRIZE_ENABLED ? supabase.rpc('rank_board_rows', { p_season: current, p_prize_only: true }) : { data: null },
      // Mostra quem está inscrito hoje, então só vale para o mês atual.
      isPast ? { data: null } : supabase.rpc('rank_warm_regions'),
      supabase.rpc('rank_friends'),
      inviteCode ? supabase.rpc('rank_friend_preview', { p_code: inviteCode }) : { data: null },
      supabase.rpc('rank_manual_open'),
      supabase
        .from('rank_manual_activities')
        .select('id, kind, day, minutes')
        .gte('day', days[days.length - 1].value)
        .order('day', { ascending: false })
        .order('created_at', { ascending: false }),
      supabase.rpc('rank_personal_board', { p_season: current }),
      supabase.rpc('rank_personal_mine', { p_season: current }),
      supabase.rpc('photo_hidden_mine'),
    ]);

  if (error || !regions?.length) {
    return (
      <Card>
        <CardContent className="py-14 text-center text-sm text-muted-foreground">
          O rank está indisponível no momento. Tente de novo mais tarde.
        </CardContent>
      </Card>
    );
  }

  const [{ data: local }, { data: friendBoard }, { data: friendCode }, { data: duels }, { data: lastDuels }, { data: duelMe }, { data: alerts }, { data: groups }] = me
    ? await Promise.all([
        supabase.rpc('rank_board_rows', { p_season: current, p_region_id: me.region_id }),
        supabase.rpc('rank_friends_rows', { p_season: current }),
        supabase.rpc('rank_friend_code', {}),
        // O duelo é da semana, então só aparece junto do mês atual.
        isPast ? { data: null } : supabase.rpc('rank_duel_board', {}),
        isPast ? { data: null } : supabase.rpc('rank_duel_board', { p_last: true }),
        supabase.rpc('rank_duel_me'),
        supabase.rpc('rank_alerts'),
        supabase.rpc('rank_groups_mine'),
      ])
    : [{ data: null }, { data: null }, { data: null }, { data: null }, { data: null }, { data: null }, { data: null }, { data: null }];

  const regionRows = (board ?? []) as RegionRow[];
  const ranked = regionRows.filter((r) => r.score !== null);
  const myRegion = regions.find((r) => r.id === me?.region_id);
  const myRegionRow = ranked.find((r) => r.region_id === me?.region_id);
  const topRegions = ranked.filter((r, i) => i < 5 || r.region_id === me?.region_id);
  const mine = (df ?? []).find((r) => r.is_me);
  const mineLocal = (local ?? []).find((r) => r.is_me);
  const requests = (friendRows ?? []).filter((f) => f.status === 'recebido');
  const friends = (friendRows ?? []).filter((f) => f.status !== 'recebido');
  const hasFriends = friends.some((f) => f.status === 'amigos');
  const invite = invites?.find((i) => i.status === 'nenhum' || i.status === 'recebido');
  const hottest = ranked[0];
  const daysLeft = daysLeftInSeason();

  const message = rankMessage(df ?? [], isPast);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-display text-3xl font-extrabold">Rank do DF</h1>
        <RulesDialog manualOpen={!!manualOpen} />
      </div>

      {me && invite && <FriendInviteCard code={inviteCode!} name={invite.display_name} received={invite.status === 'recebido'} />}

      <ProfileNotice show={!!me && joinedBeforeProfile(me.consent_at)} />

      {!isPast && <OvertakenCard alerts={alerts ?? []} />}

      {me ? (
        <section className="rounded-lg bg-accent p-5 text-accent-foreground" aria-label="Seu placar">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate font-bold">
                {me.display_name} · {myRegion?.name}
              </p>
              <p className="font-display text-6xl font-extrabold leading-tight tabular-nums">
                {formatPoints(mine?.points ?? 0)}
                <span className="ml-2 text-xl">pontos</span>
              </p>
            </div>
            <EditDialog
              regions={regions}
              current={me}
              photo={{ url: profile?.avatar_url ?? null, uploaded: !!profile?.photo_name, name: me.display_name, shown: me.show_photo, hidden: !!photoHidden }}
            />
          </div>

          {mine && (
            <dl className="mt-3 grid grid-cols-4 gap-1.5 sm:gap-2">
              {[
                { label: 'no DF', value: `${mine.place}º` },
                { label: 'região', value: mineLocal && myRegionRow ? `${mineLocal.place}º` : '–' },
                { label: mine.active_days === 1 ? 'dia' : 'dias', value: mine.active_days },
                { label: 'minutos', value: formatPoints(mine.minutes) },
              ].map(({ label, value }) => (
                <div key={label} className="flex flex-col items-center rounded-md bg-black/10 px-1 py-2">
                  <dt className="order-last text-xs font-bold">{label}</dt>
                  <dd className="font-display text-xl font-extrabold leading-tight tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>
          )}

          {message && <p className="mt-3 font-bold">{message}</p>}

          {mine && (
            <ShareCardDialog
              code={friendCode}
              card={positionCard({
                name: me.display_name,
                region: myRegion?.name ?? 'DF',
                season: current,
                mine,
                regionPlace: mineLocal && myRegionRow ? mineLocal.place : null,
                medals: medals ?? [],
              })}
            >
              <button
                type="button"
                className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-accent-foreground font-bold text-accent"
              >
                <Share2 className="h-5 w-5" aria-hidden /> Compartilhar nos Stories
              </button>
            </ShareCardDialog>
          )}
        </section>
      ) : (
        <section className="rounded-lg bg-accent p-5 text-accent-foreground">
          <div className="flex items-center gap-4">
            <span className="shrink-0 rounded-full bg-card">
              <DumbbellMascot size={76} />
            </span>
            <div>
              <h2 className="font-display text-2xl font-extrabold leading-tight">
                {invite ? `${invite.display_name} desafiou você` : 'Sua região precisa de você'}
              </h2>
              <p className="mt-1 font-semibold">
                {invite
                  ? 'Entre no rank para topar o desafio. É de graça.'
                  : 'Treine, some pontos e ganhe medalhas todo mês. É de graça.'}
              </p>
            </div>
          </div>
          <div className="mt-4">
            <JoinDialog regions={regions} suggestedName={profile?.full_name?.split(' ')[0] ?? ''} />
          </div>
        </section>
      )}

      {me && !isPast && manualOpen && <ManualEntryCard days={days} entries={manualEntries ?? []} />}

      {me && !isPast && (
        <Card>
          <CardContent className="px-4 py-3">
            <HealthConnect userId={user!.id} consented={!!me.health_consent_at} />
          </CardContent>
        </Card>
      )}

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <MonthSwitch isPast={isPast} />
        <p className="text-sm text-muted-foreground">
          {isPast
            ? `Resultado de ${seasonLabel(current)}`
            : daysLeft === 1
              ? 'Último dia do mês!'
              : `Faltam ${daysLeft} dias`}
        </p>
      </div>

      <RankTabs
        friendRequests={requests.length}
        panels={{
          geral: (
            <Panel title="Quem está na frente no DF">
              <RankList
                key={current}
                rows={df ?? []}
                source={{ p_season: current }}
                emptyText="Ninguém pontuou neste mês. Que tal abrir o placar?"
              />
            </Panel>
          ),
          amigos: (
            <div className="space-y-4">
              <Panel title="Você e seus amigos" subtitle="Só aparece quem aceitou o convite.">
                {me && friendCode ? (
                  <>
                    {requests.length > 0 && (
                      <Link href="/aluno/amigos" className="block py-2 text-sm font-bold underline">
                        {requests.length === 1 ? 'Ver pedido de amizade' : `Ver ${requests.length} pedidos de amizade`}
                      </Link>
                    )}
                    {hasFriends ? <RankList key={current} rows={friendBoard ?? []} emptyText="" /> : !requests.length && <NoFriendsYet />}
                    <ChallengeFriendsButton code={friendCode} mine={isPast ? undefined : mine} />
                  </>
                ) : (
                  <RankList rows={[]} emptyText="Entre no rank para desafiar seus amigos." />
                )}
              </Panel>
              {me && (
                <Panel title="Seus grupos" subtitle="Academia, trabalho ou família, com uma meta por semana.">
                  {!!groups?.length && <GroupList groups={groups} />}
                  <CreateGroupButton variant="secondary" />
                </Panel>
              )}
            </div>
          ),
          regiao: myRegion ? (
            <div className="space-y-4">
              <DuelCard
                duels={duels ?? []}
                last={lastDuels ?? []}
                me={duelMe?.[0]}
                names={new Map(regions.map((r) => [r.id, r.name]))}
                regionName={myRegion.name}
              />
              <Panel
                title={myRegion.name}
                subtitle={
                  myRegionRow
                    ? `${myRegionRow.place}º lugar entre as regiões · nota ${formatPoints(Math.round(Number(myRegionRow.score)))} · ${myRegionRow.participants} pessoas`
                    : `A lista completa abre quando ${RANK_RULES.minRegionParticipants} pessoas pontuarem.`
                }
              >
                <RankList
                  key={current}
                  rows={local ?? []}
                  source={{ p_season: current, p_region_id: me!.region_id }}
                  emptyText="Você ainda não pontuou neste mês."
                />
                {!duels?.length && <InviteButton regionName={myRegion.name} />}
              </Panel>
            </div>
          ) : (
            <Panel title="Rank da sua região">
              <RankList rows={[]} emptyText="Entre no rank e escolha sua região para ver quem está na frente nela." />
            </Panel>
          ),
          personais: (
            <div className="space-y-4">
              {!isPast && myPersonal?.[0] && <MyPersonalCard key={String(!!me)} joined={!!me} mine={myPersonal[0]} />}
              <Panel title="Rank dos personais" subtitle="A média de pontos dos alunos de cada personal.">
                <PersonalBoard rows={personals ?? []} mineLabel="seu personal" isPast={isPast} />
              </Panel>
            </div>
          ),
          mapa: (
            <div className="space-y-4">
              {hottest ? (
                <section
                  aria-label="Região mais quente"
                  className="flex items-center gap-4 rounded-lg bg-gradient-to-r from-[#c4122f] to-[#b8480c] p-5 text-white"
                >
                  <span className="tp-flame text-4xl" aria-hidden>
                    🔥
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold">{isPast ? 'A mais quente do mês' : 'Região mais quente agora'}</p>
                    <h2 className="font-display text-2xl font-extrabold leading-tight">{hottest.name}</h2>
                  </div>
                  <p className="shrink-0 text-center">
                    <span className="block font-display text-3xl font-extrabold leading-none tabular-nums">
                      {formatPoints(Math.round(Number(hottest.score)))}
                    </span>
                    <span className="text-xs font-bold">nota</span>
                  </p>
                </section>
              ) : (
                !isPast && (
                  <section
                    aria-label="Região mais quente"
                    className="flex items-center gap-4 rounded-lg bg-gradient-to-r from-[#1f3f66] to-[#1c6663] p-5 text-white"
                  >
                    <span className="text-4xl" aria-hidden>
                      🧊
                    </span>
                    <div>
                      <h2 className="font-display text-xl font-extrabold leading-tight">Quem vai esquentar o DF primeiro?</h2>
                      <p className="mt-1 text-sm font-semibold">
                        A primeira região com {RANK_RULES.minRegionParticipants} pessoas pontuando pega fogo no mapa.
                      </p>
                    </div>
                  </section>
                )
              )}
              <Panel title="Mapa de calor" subtitle="Quanto mais quente a cor, maior a nota da região.">
                <RegionHeatMap
                  key={current}
                  regions={regionRows}
                  warmIds={(warm ?? []).map((w) => w.region_id)}
                  myRegionId={me?.region_id ?? null}
                />
                {!hottest && !isPast && myRegion && <InviteButton regionName={myRegion.name} />}
              </Panel>
              {!!ranked.length && (
                <Panel title="Disputa das regiões">
                  <RegionList rows={topRegions} top={Number(ranked[0].score)} myRegionId={me?.region_id} />
                  {ranked.length > topRegions.length && (
                    <details>
                      <summary className="cursor-pointer py-2 text-sm font-bold">Ver as {ranked.length} regiões</summary>
                      <RegionList rows={ranked} top={Number(ranked[0].score)} myRegionId={me?.region_id} />
                    </details>
                  )}
                  <p className="text-xs text-muted-foreground">
                    A nota é a média de pontos por participante, com um ajuste para que regiões com pouca gente não levem
                    vantagem.
                  </p>
                </Panel>
              )}
            </div>
          ),
          // Dia digitado não vale medalha, então o progresso não aparece para quem registrou à mão.
          medalhas: (
            <MedalGrid
              earned={medals ?? []}
              activeDays={isPast || mine?.manual ? null : (mine?.active_days ?? 0)}
              name={me?.display_name ?? profile?.full_name?.split(' ')[0] ?? 'Eu'}
              friendCode={friendCode}
            />
          ),
          premio: prize?.length ? (
            <Panel title="Na disputa do prêmio" subtitle="Só quem se inscreveu para concorrer neste mês.">
              <RankList key={current} rows={prize} source={{ p_season: current, p_prize_only: true }} emptyText="" />
            </Panel>
          ) : null,
        }}
      />
    </div>
  );
}

function Panel({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <Card>
      <CardContent className="space-y-4 p-4 sm:p-6">
        <div>
          <h2 className="font-display text-xl font-extrabold">{title}</h2>
          {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
        </div>
        {children}
      </CardContent>
    </Card>
  );
}

function RegionList({ rows, top, myRegionId }: { rows: RegionRow[]; top: number; myRegionId?: number }) {
  return (
    <ol className="space-y-3">
      {rows.map((r) => (
        <li key={r.region_id} className="flex items-center gap-3">
          <span className="w-8 shrink-0 text-center font-display font-extrabold tabular-nums text-muted-foreground">{r.place}º</span>
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0 truncate font-bold">
                {r.name}
                {r.region_id === myRegionId && <span className="ml-1.5 text-xs font-semibold text-muted-foreground">sua região</span>}
              </span>
              <span className="shrink-0 text-xs text-muted-foreground">
                {r.participants} pessoas ·{' '}
                <span className="font-display text-base font-extrabold tabular-nums text-foreground">{formatPoints(Math.round(Number(r.score)))}</span>
              </span>
            </div>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
              <div
                className={cn('h-full rounded-full', r.place === 1 ? 'bg-gold' : 'bg-accent')}
                style={{ width: `${top > 0 ? (Number(r.score) / top) * 100 : 0}%` }}
              />
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}
