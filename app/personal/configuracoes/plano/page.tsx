import { Suspense } from 'react';
import { createClient } from '@/lib/supabase/server';
import { PlanManager } from '@/components/personal/plan-manager';
import { FailedRenewalNotice } from '@/components/personal/failed-renewal-notice';
import { paidPlansOpen, UPCOMING_FREE_LIMIT } from '@/lib/plan-offer';

export default async function PlanoPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profile } = await supabase.from('profiles').select('plan, stripe_customer_id').eq('id', user!.id).single();

  const paidOpen = paidPlansOpen();

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">Planos</h1>
        <p className="mt-1 text-muted-foreground">
          {paidOpen
            ? 'Escolha seu plano e cuide da sua assinatura.'
            : `Os planos pagos ainda não abriram e nada é cobrado. Quando abrirem, o Grátis passa a valer para até ${UPCOMING_FREE_LIMIT} alunos.`}
        </p>
      </div>
      {paidOpen && (
        <Suspense fallback={null}>
          <FailedRenewalNotice customerId={profile?.stripe_customer_id} onPlanPage />
        </Suspense>
      )}
      <Suspense fallback={null}>
        <PlanManager plan={profile?.plan ?? 'free'} paidOpen={paidOpen} />
      </Suspense>
      {!paidOpen && (
        <p className="text-sm text-muted-foreground">
          Durante os testes, sua marca, a página pública e o relatório em PDF estão liberados em qualquer plano.
        </p>
      )}
    </div>
  );
}
