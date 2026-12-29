import { CallClassButton, PersonalRankForm } from '@/components/personal/personal-rank-form';
import { PersonalBoard } from '@/components/rank/personal-board';
import { MonthSwitch } from '@/components/rank/rank-tabs';
import { Card, CardContent } from '@/components/ui/card';
import { createClient } from '@/lib/supabase/server';
import { formatPoints, PERSONAL_RULES, personalNextStep, season, seasonLabel } from '@/lib/rank';

export default async function PersonalRankPage(props: { searchParams: Promise<{ mes?: string }> }) {
  const isPast = (await props.searchParams).mes === 'anterior';
  const current = season(isPast ? -1 : 0);
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [{ data: profile }, { data: me, error }, { data: rows }, { data: progressRows }] = await Promise.all([
    supabase.from('profiles').select('full_name').eq('id', user!.id).single(),
    supabase.from('rank_personals').select('display_name').eq('profile_id', user!.id).maybeSingle(),
    supabase.rpc('rank_personal_board', { p_season: current }),
    // O passo a passo é sempre sobre o mês atual.
    supabase.rpc('rank_personal_progress', { p_season: season() }),
  ]);

  if (error) {
    return (
      <Card>
        <CardContent className="py-14 text-center text-sm text-muted-foreground">
          O rank está indisponível no momento. Tente de novo mais tarde.
        </CardContent>
      </Card>
    );
  }

  const progress = progressRows?.[0] ?? { students: 0, joined: 0, counting: 0 };
  const mine = rows?.find((r) => r.is_mine);
  const nextStep = personalNextStep(progress);

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold">Rank dos personais</h1>
        <p className="text-muted-foreground">Seus alunos treinam, somam pontos e a sua turma sobe.</p>
      </div>

      {me ? (
        <section className="space-y-4 rounded-3xl bg-accent p-5 text-accent-foreground" aria-label="Sua turma">
          <div>
            <p className="truncate font-bold">Turma de {me.display_name}</p>
            {mine ? (
              <p className="font-display text-6xl font-extrabold leading-tight tabular-nums">
                {mine.place}º
                <span className="ml-2 text-xl">
                  de {mine.total} · nota {formatPoints(Math.round(Number(mine.score)))}
                </span>
              </p>
            ) : (
              <p className="font-display text-2xl font-extrabold leading-tight">
                {isPast ? 'Sua turma não apareceu neste mês' : 'Sua turma ainda não aparece'}
              </p>
            )}
          </div>
          {!isPast && (
            <>
              <dl className="grid grid-cols-3 gap-2">
                {[
                  { label: 'na turma', value: progress.students },
                  { label: 'no rank', value: progress.joined },
                  { label: `com ${PERSONAL_RULES.minDays}+ dias`, value: progress.counting },
                ].map(({ label, value }) => (
                  <div key={label} className="flex flex-col items-center rounded-md bg-black/10 px-1 py-2 text-center">
                    <dt className="order-last text-xs font-bold">{label}</dt>
                    <dd className="font-display text-xl font-extrabold leading-tight tabular-nums">{value}</dd>
                  </div>
                ))}
              </dl>
              <p className="font-bold">{nextStep ?? 'Sua turma está na disputa. Cada treino conta para a nota.'}</p>
              <CallClassButton />
            </>
          )}
        </section>
      ) : (
        <Card>
          <CardContent className="space-y-4 p-4 sm:p-6">
            <div>
              <h2 className="font-display text-xl font-extrabold">Coloque sua turma na disputa</h2>
              <p className="text-sm text-muted-foreground">
                É de graça e você só aparece se quiser. Bastam {PERSONAL_RULES.minStudents} alunos no rank com {PERSONAL_RULES.minDays} dias
                de treino no mês, e turma pequena disputa de igual para igual.
              </p>
            </div>
            <PersonalRankForm current={null} suggestedName={(profile?.full_name ?? '').slice(0, 40)} />
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="space-y-4 p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-xl font-extrabold first-letter:uppercase">{seasonLabel(current)}</h2>
            <MonthSwitch isPast={isPast} />
          </div>
          <PersonalBoard rows={rows ?? []} mineLabel="sua turma" isPast={isPast} />
        </CardContent>
      </Card>

      {me && (
        <Card>
          <CardContent className="p-4 sm:p-6">
            <PersonalRankForm key={me.display_name} current={me.display_name} suggestedName="" />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
