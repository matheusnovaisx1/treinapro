import { Suspense } from 'react';
import { createClient } from '@/lib/supabase/server';
import { PlanManager } from '@/components/personal/plan-manager';
import { paidPlansOpen } from '@/lib/plan-offer';

export default async function PlanoPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profile } = await supabase.from('profiles').select('plan').eq('id', user!.id).single();

  const paidOpen = paidPlansOpen();

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">Planos</h1>
        <p className="mt-1 text-muted-foreground">
          {paidOpen
            ? 'Escolha seu plano e cuide da sua assinatura.'
            : 'Os planos pagos ainda não abriram e nada é cobrado.'}
        </p>
      </div>
      <Suspense fallback={null}>
        <PlanManager plan={profile?.plan ?? 'free'} paidOpen={paidOpen} />
      </Suspense>
    </div>
  );
}
