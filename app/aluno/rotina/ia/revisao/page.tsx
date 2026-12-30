import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { AiApplyButton } from '@/components/aluno/ai-apply-button';
import { AiNotice } from '@/components/aluno/ai-notice';
import { AiPaywall } from '@/components/aluno/ai-paywall';
import { AiReviewButton } from '@/components/aluno/ai-review-button';
import { PageHeader } from '@/components/nav/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { aiVisible } from '@/lib/ai/config';
import { formatKg, REVIEW_MIN_LOGS, REVIEW_WINDOW_DAYS, type AiReview, type ReviewChange } from '@/lib/ai/plan';
import { createClient } from '@/lib/supabase/server';
import { formatDate, plural } from '@/lib/utils';
import { formatScheme } from '@/lib/workout-format';

export const metadata: Metadata = { title: 'Revisão da semana | TreinaPro' };

const WEEK = 7 * 86_400_000;

// A IA olha o que a pessoa anotou e sugere ajustes no treino atual. Só no plano pago.
export default async function RevisaoPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!(await aiVisible(supabase, user!.id))) redirect('/aluno/treinos');

  const [{ data: profile }, { data: access }, { data: workout }] = await Promise.all([
    supabase.from('profiles').select('personal_id').eq('id', user!.id).single(),
    supabase.from('ai_access').select('until').eq('profile_id', user!.id).maybeSingle(),
    supabase
      .from('workouts')
      .select('id, name')
      .eq('personal_id', user!.id)
      .eq('is_active', true)
      .eq('is_extra', false)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  if (profile?.personal_id) redirect('/aluno/dashboard');
  if (!workout) redirect('/aluno/rotina');

  const since = new Date(new Date().getTime() - REVIEW_WINDOW_DAYS * 86_400_000).toISOString();
  const [{ data: reviews }, { count }] = await Promise.all([
    supabase
      .from('ai_requests')
      .select('id, status, result, created_at')
      .eq('kind', 'revisar')
      .in('status', ['pronto', 'usado'])
      .order('created_at', { ascending: false })
      .limit(1),
    supabase.from('workout_logs').select('id', { count: 'exact', head: true }).eq('workout_id', workout.id).gte('completed_at', since),
  ]);

  const paid = !!access && new Date(access.until) > new Date();
  const last = reviews?.[0];
  const nextAt = last ? new Date(new Date(last.created_at).getTime() + WEEK) : null;
  const fresh = !!nextAt && nextAt > new Date();
  const review = fresh ? (last!.result as unknown as AiReview) : null;
  const missing = REVIEW_MIN_LOGS - (count ?? 0);

  return (
    <div className="space-y-6">
      <PageHeader title="Revisão da semana" back={{ href: '/aluno/treinos', label: 'Treinos' }} text={review ? review.summary : `Seu treino atual: ${workout.name}`} />

      {review ? (
        <>
          {review.changes.length > 0 ? (
            <section>
              <h2 className="mb-2 px-1 font-display text-lg font-bold">{last!.status === 'usado' ? 'O que mudou' : 'O que mudar'}</h2>
              <ul className="overflow-hidden rounded-3xl bg-card">
                {review.changes.map((c) => (
                  <li key={`${c.dayKey}:${c.exercise_id}`} className="group pl-4">
                    <div className="border-b py-3 pr-4 group-last:border-0">
                      <p className="font-bold leading-snug">
                        {c.name} <span className="font-normal text-muted-foreground">no treino {c.dayKey}</span>
                      </p>
                      <ChangeLine change={c} />
                      <p className="text-sm text-muted-foreground">{c.reason}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ) : (
            <Card>
              <CardContent className="p-5 pt-5 font-bold">Está indo bem. Mantenha o treino como está.</CardContent>
            </Card>
          )}
          <Card>
            <CardContent className="p-5 pt-5">
              <h2 className="font-display text-lg font-bold">Próxima semana</h2>
              <p className="mt-1 text-muted-foreground">{review.next_step}</p>
            </CardContent>
          </Card>
          <AiNotice />
          {last!.status === 'pronto' && review.changes.length > 0 && <AiApplyButton id={last!.id} label="Aplicar no meu treino" done="Treino atualizado" />}
          <p className="text-center text-sm text-muted-foreground">Próxima revisão a partir de {formatDate(nextAt!)}.</p>
        </>
      ) : !paid ? (
        <AiPaywall title="Seu treino acompanha você" text="Toda semana, a IA olha as cargas e o esforço que você anotou e sugere o próximo passo." />
      ) : missing > 0 ? (
        <Card>
          <CardContent className="space-y-4 p-5 pt-5">
            <div>
              <h2 className="font-display text-lg font-bold">{missing === 1 ? 'Falta' : 'Faltam'} {plural(missing, 'treino')}</h2>
              <p className="mt-1 text-muted-foreground">
                Com {REVIEW_MIN_LOGS} treinos feitos, já dá para sugerir ajustes. Anote o peso e as repetições para a sugestão ficar melhor.
              </p>
            </div>
            <Button variant="accent" className="w-full" asChild>
              <Link href="/aluno/treinos">
                Ir para o treino <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <AiReviewButton />
          <AiNotice />
        </>
      )}
    </div>
  );
}

function ChangeLine({ change: { before, after, load_kg, unit } }: { change: ReviewChange }) {
  const scheme = formatScheme({ ...after, unit });
  const parts = [
    ...(formatScheme({ ...before, unit }) !== scheme ? [`${formatScheme({ ...before, unit })} vira ${scheme}`] : []),
    ...(before.rest_seconds !== after.rest_seconds ? [`pausa de ${after.rest_seconds}s`] : []),
    ...(load_kg !== null ? [`tente ${formatKg(load_kg)}`] : []),
  ].join(', ');
  return <p className="font-semibold text-accent">{parts.charAt(0).toUpperCase() + parts.slice(1)}</p>;
}
