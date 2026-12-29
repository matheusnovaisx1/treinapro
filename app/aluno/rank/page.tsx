import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { HealthConnect } from '@/components/rank/health-sync';
import { RegionHeatMap } from '@/components/rank/heat-map';
import { ParticipationForm } from '@/components/rank/participation-form';
import { RankList } from '@/components/rank/rank-list';
import { medal } from '@/lib/challenges';
import { MIN_WALK_MINUTES } from '@/lib/health';
import { MEDALS, PRIZE_ENABLED, RANK_RULES, season, seasonLabel, type RankRow, type RegionRow } from '@/lib/rank';
import type { MedalKind } from '@/lib/supabase/database.types';
import { cn } from '@/lib/utils';

export default async function RankPage({ searchParams }: { searchParams: { mes?: string } }) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isPast = searchParams.mes === 'anterior';
  const current = season(isPast ? -1 : 0);

  const [{ data: regions, error }, { data: me }, { data: profile }, { data: board }, { data: df }, { data: medals }, { data: prize }] =
    await Promise.all([
      supabase.from('rank_regions').select('id, name').order('name'),
      supabase.from('rank_participants').select('region_id, display_name, health_consent_at').eq('profile_id', user!.id).maybeSingle(),
      supabase.from('profiles').select('full_name').eq('id', user!.id).single(),
      supabase.rpc('rank_region_board', { p_season: current }),
      supabase.rpc('rank_leaderboard', { p_season: current }),
      supabase.from('rank_medals').select('id, season, kind, place').eq('profile_id', user!.id).order('season', { ascending: false }),
      supabase.rpc('rank_leaderboard', { p_season: current, p_prize_only: true }),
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

  const { data: local } = me
    ? await supabase.rpc('rank_leaderboard', { p_season: current, p_region_id: me.region_id })
    : { data: [] as RankRow[] };

  const regionRows = (board ?? []) as RegionRow[];
  const ranked = regionRows.filter((r) => r.score !== null);
  const myRegion = regions.find((r) => r.id === me?.region_id);
  const topRegions = ranked.filter((r, i) => i < 5 || r.region_id === me?.region_id);
  const mine = (df ?? []).find((r) => r.is_me);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">Rank do DF</h1>
        <p className="text-sm text-muted-foreground">
          {me ? 'Treine, some pontos e leve sua região ao topo.' : 'Entre de graça e treine pela sua região.'}
        </p>
      </div>

      {me ? (
        <Card>
          <CardContent className="space-y-4 p-5">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="text-sm text-muted-foreground">
                  {me.display_name} · {myRegion?.name}
                </p>
                <p className="font-display text-3xl font-bold tabular-nums">
                  {mine?.points ?? 0} <span className="text-base font-semibold text-muted-foreground">pontos</span>
                </p>
              </div>
              <p className="text-right text-sm text-muted-foreground">
                {mine ? `${mine.place}º lugar no DF` : isPast ? 'Sem pontos neste mês' : 'Some 20 min no dia para pontuar'}
              </p>
            </div>
            {!isPast && (
              <div className="border-t pt-4">
                <HealthConnect userId={user!.id} consented={!!me.health_consent_at} />
              </div>
            )}
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Participar do rank</CardTitle>
          </CardHeader>
          <CardContent>
            <ParticipationForm regions={regions} current={null} suggestedName={profile?.full_name?.split(' ')[0] ?? ''} />
          </CardContent>
        </Card>
      )}

      <nav className="flex gap-2 text-sm" aria-label="Mês do rank">
        {[
          { href: '/aluno/rank', label: 'Este mês', active: !isPast },
          { href: '/aluno/rank?mes=anterior', label: 'Mês passado', active: isPast },
        ].map((l) => (
          <Link
            key={l.href}
            href={l.href}
            aria-current={l.active ? 'page' : undefined}
            className={cn(
              'rounded-full border px-4 py-2 font-medium',
              l.active ? 'border-accent text-accent' : 'text-muted-foreground'
            )}
          >
            {l.label}
          </Link>
        ))}
      </nav>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Mapa de calor · {seasonLabel(current)}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <RegionHeatMap key={current} regions={regionRows} myRegionId={me?.region_id ?? null} />
          <RegionList rows={topRegions} myRegionId={me?.region_id} />
          {ranked.length > topRegions.length && (
            <details>
              <summary className="cursor-pointer text-sm font-medium text-accent">Ver as {ranked.length} regiões</summary>
              <RegionList rows={ranked} myRegionId={me?.region_id} />
            </details>
          )}
          <p className="text-xs text-muted-foreground">
            A nota é a média de pontos por participante, com um ajuste para que regiões com pouca gente não levem vantagem.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Quem está na frente</CardTitle>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="df">
            <TabsList>
              <TabsTrigger value="df">Distrito Federal</TabsTrigger>
              {myRegion && <TabsTrigger value="regiao">{myRegion.name}</TabsTrigger>}
              {!!prize?.length && <TabsTrigger value="premio">Prêmio</TabsTrigger>}
            </TabsList>
            <TabsContent value="df" className="pt-3">
              <RankList rows={(df ?? []) as RankRow[]} emptyText="Ninguém pontuou neste mês. Que tal ser a primeira pessoa?" />
            </TabsContent>
            {myRegion && (
              <TabsContent value="regiao" className="space-y-3 pt-3">
                <RankList rows={(local ?? []) as RankRow[]} emptyText="Você ainda não pontuou neste mês." />
                {ranked.every((r) => r.region_id !== myRegion.id) && (
                  <p className="text-center text-xs text-muted-foreground">
                    A lista da região abre quando {RANK_RULES.minRegionParticipants} pessoas pontuarem. Chame a galera!
                  </p>
                )}
              </TabsContent>
            )}
            {!!prize?.length && (
              <TabsContent value="premio" className="space-y-3 pt-3">
                <p className="text-sm text-muted-foreground">Só quem se inscreveu para concorrer ao prêmio deste mês.</p>
                <RankList rows={prize as RankRow[]} emptyText="" />
              </TabsContent>
            )}
          </Tabs>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Medalhas</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {!!medals?.length && (
            <ul className="grid gap-2 sm:grid-cols-2">
              {medals.map((m) => {
                const info = MEDALS[m.kind as MedalKind];
                return (
                  <li key={m.id} className="flex items-center gap-3 rounded-lg border border-gold/40 bg-gold/10 p-3">
                    <span className="text-2xl">{info.podium ? medal(m.place) : info.emoji}</span>
                    <span>
                      <span className="block text-sm font-semibold">{info.label}</span>
                      <span className="text-xs text-muted-foreground">{seasonLabel(m.season)}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
          <div>
            <p className="mb-2 text-sm text-muted-foreground">Em disputa todo mês, entregues no dia 3 do mês seguinte:</p>
            <ul className="space-y-2.5">
              {Object.values(MEDALS).map((m) => (
                <li key={m.label} className="flex items-center gap-3 text-sm">
                  <span className="w-7 shrink-0 text-center text-xl">{m.emoji}</span>
                  <span>
                    <span className="block font-medium">{m.label}</span>
                    <span className="text-xs text-muted-foreground">{m.how}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Como funciona a pontuação</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
            <li>
              Treinou pelo menos {RANK_RULES.minMinutes} minutos no dia: {RANK_RULES.dayPoints} pontos, mais 1 ponto por minuto.
            </li>
            <li>Contam até {RANK_RULES.maxMinutes} minutos por dia, então o máximo é 100 pontos.</li>
            <li>Valem os {RANK_RULES.bestDaysPerWeek} melhores dias da semana. Descansar não tira você da disputa.</li>
            <li>
              Sem relógio: o iPhone percebe sozinho caminhadas e corridas de {MIN_WALK_MINUTES} minutos ou mais, em ritmo
              rápido, com o celular junto de você.
            </li>
            <li>Com relógio ou anel: valem também musculação, bike, natação e outros treinos com batimentos medidos.</li>
            <li>Treino digitado à mão ou só com cronômetro não vale.</li>
            {!PRIZE_ENABLED && <li>Participar é de graça. Ainda não há taxa nem prêmio em dinheiro.</li>}
          </ul>
        </CardContent>
      </Card>

      {me && (
        <details className="rounded-xl border bg-card p-5">
          <summary className="cursor-pointer text-sm font-medium">Editar apelido, região ou sair do rank</summary>
          <div className="pt-4">
            <ParticipationForm regions={regions} current={me} suggestedName="" />
          </div>
        </details>
      )}
    </div>
  );
}

function RegionList({ rows, myRegionId }: { rows: RegionRow[]; myRegionId?: number }) {
  return (
    <ol className="divide-y text-sm">
      {rows.map((r) => (
        <li key={r.region_id} className="flex items-center gap-3 py-2">
          <span className="w-8 shrink-0 text-center font-bold">{medal(r.place!) ?? `${r.place}º`}</span>
          <span className={cn('min-w-0 flex-1 truncate', r.region_id === myRegionId && 'font-semibold text-accent')}>{r.name}</span>
          <span className="text-muted-foreground">{r.participants} pessoas</span>
          <span className="w-12 text-right font-semibold tabular-nums">{Math.round(Number(r.score))}</span>
        </li>
      ))}
    </ol>
  );
}
