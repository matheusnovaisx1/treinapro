import type { Metadata } from 'next';
import Link from 'next/link';
import { Share2 } from 'lucide-react';
import { FoldedList } from '@/components/folded-list';
import { PageHeader } from '@/components/nav/page-header';
import { MonthSwitch } from '@/components/rank/rank-tabs';
import { ShareCardDialog } from '@/components/rank/share-card';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { DumbbellMascot } from '@/components/ui/mascot';
import { StillMascot } from '@/components/ui/sport-mascots';
import { formatKg, loadRecap, monthName } from '@/lib/month-recap';
import { season } from '@/lib/rank';
import { recapCard, recapPose } from '@/lib/rank-card';
import { createClient } from '@/lib/supabase/server';
import { plural } from '@/lib/utils';

export const metadata: Metadata = { title: 'Resumo do mês | TreinaPro' };

export default async function ResumoPage(props: { searchParams: Promise<{ mes?: string }> }) {
  const isPast = (await props.searchParams).mes === 'anterior';
  const month = season(isPast ? -1 : 0);
  const name = monthName(month);

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const [{ data: student }, { data: profile }, { data: participant }] = await Promise.all([
    supabase.from('students').select('id').eq('profile_id', user!.id).maybeSingle(),
    supabase.from('profiles').select('full_name').eq('id', user!.id).single(),
    supabase.from('rank_participants').select('display_name').eq('profile_id', user!.id).maybeSingle(),
  ]);
  const [recap, { data: friendCode }] = await Promise.all([
    loadRecap(supabase, user!.id, student?.id, month),
    participant ? supabase.rpc('rank_friend_code', {}) : { data: null },
  ]);

  return (
    <div className="space-y-5">
      <PageHeader title={`Seu ${name}`} back={{ href: '/aluno/evolucao', label: 'Evolução' }} />
      <MonthSwitch isPast={isPast} label="Mês do resumo" />

      {recap.days || recap.workouts ? (
        <>
          <section className="rounded-3xl bg-accent p-5 text-accent-foreground" aria-label="Seu mês">
            <p className="font-display text-6xl font-black leading-none tracking-tight tabular-nums">
              {recap.days}
              <span className="ml-1.5 text-lg font-extrabold tracking-normal">{recap.days === 1 ? 'dia de treino' : 'dias de treino'}</span>
            </p>
            <p className="mt-3 text-sm font-semibold">
              {[
                !!recap.workouts && `${plural(recap.workouts, 'treino feito', 'treinos feitos')} no app`,
                recap.bestRun > 1 && `melhor sequência de ${recap.bestRun} dias`,
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
            {recap.manual && <p className="mt-1 text-sm">Inclui treino registrado à mão. O card leva a marca “manual”.</p>}
            <ShareCardDialog card={recapCard(participant?.display_name ?? profile?.full_name ?? '', recap)} code={friendCode}>
              <button
                type="button"
                className="mt-4 flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-black/15 px-4 font-bold hover:bg-black/20"
              >
                <Share2 className="h-5 w-5" aria-hidden /> Postar meu mês
              </button>
            </ShareCardDialog>
          </section>

          <section>
            <h2 className="mb-2 px-1 font-display text-lg font-bold">Cargas que subiram</h2>
            {recap.gains.length ? (
              <FoldedList more={(n) => `Ver as ${n} cargas`}>
                {recap.gains.map((g) => (
                  <li key={g.id} className="flex items-center justify-between gap-3 border-b py-3.5 last:border-0">
                    <span className="min-w-0 truncate font-bold">{g.name}</span>
                    <span className="shrink-0 tabular-nums text-muted-foreground">
                      {formatKg(g.from)} → <strong className="font-display text-foreground">{formatKg(g.to)} kg</strong>
                    </span>
                  </li>
                ))}
              </FoldedList>
            ) : (
              <p className="rounded-3xl bg-card p-5 text-sm text-muted-foreground">
                Anote o peso durante o treino. Quando ele passar o seu maior, aparece aqui.
              </p>
            )}
          </section>

          <section>
            <h2 className="mb-2 px-1 font-display text-lg font-bold">Medalhas do mês</h2>
            {recap.medals.length ? (
              <FoldedList more={(n) => `Ver as ${n} medalhas`}>
                {recap.medals.map((m) => (
                  <li key={m.id} className="flex items-center gap-3.5 border-b py-3 last:border-0">
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-gold bg-gold/20">
                      <StillMascot pose={recapPose(m.kind)} className="h-9 w-9" />
                    </span>
                    <span className="min-w-0">
                      <span className="block font-bold leading-snug">{m.label}</span>
                      {m.place && <span className="block text-sm text-muted-foreground">{m.place}º lugar</span>}
                    </span>
                  </li>
                ))}
              </FoldedList>
            ) : (
              <p className="rounded-3xl bg-card p-5 text-sm text-muted-foreground">Nenhuma medalha neste mês.</p>
            )}
            {participant && <p className="mt-2 px-1 text-sm text-muted-foreground">As medalhas do rank saem no dia 3 do mês seguinte.</p>}
          </section>
        </>
      ) : (
        <EmptyState
          illustration={<DumbbellMascot />}
          title={isPast ? `Sem treinos em ${name}` : 'Seu mês começa no primeiro treino'}
          description={isPast ? 'Treine neste mês e o resumo aparece aqui.' : 'Conclua um treino e o resumo aparece aqui, pronto para postar.'}
        >
          <Button variant="accent" asChild>
            <Link href="/aluno/treinos">Ver meus treinos</Link>
          </Button>
        </EmptyState>
      )}
    </div>
  );
}
