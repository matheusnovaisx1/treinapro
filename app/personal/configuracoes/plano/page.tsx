import { PageHeader } from '@/components/nav/page-header';
import { Suspense } from 'react';
import { createClient } from '@/lib/supabase/server';
import { PurchaseTerms } from '@/components/legal/purchase-terms';
import { PlanManager } from '@/components/personal/plan-manager';
import { FailedRenewalNotice } from '@/components/personal/failed-renewal-notice';
import { paidPlansOpen } from '@/lib/plan-offer';

export default async function PlanoPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profile } = await supabase.from('profiles').select('plan, stripe_customer_id').eq('id', user!.id).single();

  const paidOpen = paidPlansOpen();

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader
        title="Planos"
        back={{ href: '/personal/mais', label: 'Perfil' }}
        text={paidOpen ? 'Escolha seu plano e cuide da sua assinatura.' : 'Os planos pagos ainda não abriram e nada é cobrado.'}
      />
      {paidOpen && (
        <Suspense fallback={null}>
          <FailedRenewalNotice customerId={profile?.stripe_customer_id} onPlanPage />
        </Suspense>
      )}
      <Suspense fallback={null}>
        <PlanManager plan={profile?.plan ?? 'free'} paidOpen={paidOpen} />
      </Suspense>
      {paidOpen && <PurchaseTerms />}
    </div>
  );
}
