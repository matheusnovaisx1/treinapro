import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AiApplyButton } from '@/components/aluno/ai-apply-button';
import { AiNotice } from '@/components/aluno/ai-notice';
import { AiPaywall } from '@/components/aluno/ai-paywall';
import { AiPlanForm } from '@/components/aluno/ai-plan-form';
import { ExerciseHowTo } from '@/components/exercise-how-to';
import { PageHeader } from '@/components/nav/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { aiVisible } from '@/lib/ai/config';
import { estimateMinutes, type AiPlan, type Answers } from '@/lib/ai/plan';
import { createClient } from '@/lib/supabase/server';
import { formatScheme } from '@/lib/workout-format';

export const metadata: Metadata = { title: 'Treino com IA | TreinaPro' };

// Treino montado pela IA, para quem treina sem personal. O primeiro é grátis.
export default async function TreinoComIaPage(props: { searchParams: Promise<{ refazer?: string }> }) {
  const { refazer } = await props.searchParams;
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!(await aiVisible(supabase, user!.id))) redirect('/aluno/rotina');

  const [{ data: profile }, { data: access }, { data: requests }] = await Promise.all([
    supabase.from('profiles').select('personal_id').eq('id', user!.id).single(),
    supabase.from('ai_access').select('until').eq('profile_id', user!.id).maybeSingle(),
    supabase
      .from('ai_requests')
      .select('id, status, input, result, created_at')
      .eq('kind', 'criar')
      .in('status', ['pronto', 'usado'])
      .order('created_at', { ascending: false })
      .limit(1),
  ]);
  if (profile?.personal_id) redirect('/aluno/dashboard');

  const paid = !!access && new Date(access.until) > new Date();
  const last = requests?.[0];
  const canCreate = paid || !last;
  const ready = last?.status === 'pronto' && !(refazer && canCreate) ? last : null;
  const plan = ready?.result as AiPlan | null | undefined;

  return (
    <div className="space-y-6">
      <PageHeader
        title={plan ? plan.title : 'Treino com IA'}
        back={{ href: '/aluno/rotina', label: 'a escolha de treino' }}
        text={plan ? plan.summary : canCreate && 'Responda e receba um treino para o seu dia a dia.'}
      />

      {plan ? (
        <>
          {plan.days.map((day) => (
            <section key={day.key} aria-label={`Treino ${day.key}`}>
              <div className="mb-2 flex items-baseline justify-between gap-3 px-1">
                <h2 className="min-w-0 font-display text-lg font-bold">
                  {day.key}. {day.label}
                </h2>
                <span className="shrink-0 text-sm text-muted-foreground">cerca de {estimateMinutes(day.exercises)} min</span>
              </div>
              <ul className="overflow-hidden rounded-3xl bg-card">
                {day.exercises.map((e) => (
                  <li key={e.uid} className="group pl-4">
                    <div className="flex items-center gap-3 border-b py-3 pr-4 group-last:border-0">
                      <div className="min-w-0 flex-1">
                        <p className="font-bold leading-snug">{e.name}</p>
                        <p className="text-sm text-muted-foreground">
                          {formatScheme(e)}, pausa de {e.rest_seconds}s
                        </p>
                        {e.notes && <p className="text-sm text-muted-foreground">{e.notes}</p>}
                      </div>
                      <ExerciseHowTo name={e.name} className="shrink-0 py-2" />
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          <Card>
            <CardContent className="p-5 pt-5">
              <h2 className="font-display text-lg font-bold">Como evoluir</h2>
              <p className="mt-1 text-muted-foreground">{plan.progression}</p>
            </CardContent>
          </Card>
          <AiNotice />
          <div className="space-y-2">
            <AiApplyButton id={ready!.id} prepare label="Usar este treino" done="Treino salvo! Bora começar 💪" />
            <p className="text-center text-sm text-muted-foreground">Depois dá para editar tudo. Seu histórico continua salvo.</p>
            {paid && (
              <Button variant="ghost" className="w-full" asChild>
                <Link href="/aluno/rotina/ia?refazer=1">Refazer com outras respostas</Link>
              </Button>
            )}
          </div>
        </>
      ) : canCreate ? (
        <>
          <AiPlanForm initial={(last?.input as Partial<Answers>) ?? {}} />
          <AiNotice />
        </>
      ) : (
        <>
          <AiPaywall title="Quer outro treino?" text="Você já usou seu treino grátis com IA. O plano traz um novo sempre que precisar." />
          <Button variant="outline" className="w-full" asChild>
            <Link href="/aluno/rotina">Ver treinos prontos</Link>
          </Button>
        </>
      )}
    </div>
  );
}
