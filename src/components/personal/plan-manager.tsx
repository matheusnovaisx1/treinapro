'use client';

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { Loader2, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PlanCard } from '@/components/plan-card';
import { offeredPlans } from '@/lib/plan-offer';
import type { PlanId } from '@/lib/plans';

export function PlanManager({ plan, paidOpen }: { plan: PlanId; paidOpen: boolean }) {
  const searchParams = useSearchParams();
  const [loadingTier, setLoadingTier] = useState<PlanId | null>(null);
  const [loadingPortal, setLoadingPortal] = useState(false);

  useEffect(() => {
    if (searchParams.get('success')) toast.success('Assinatura ativada! 🎉');
    if (searchParams.get('canceled')) toast.info('Assinatura não concluída.');
  }, [searchParams]);

  async function handleUpgrade(tier: PlanId) {
    setLoadingTier(tier);
    const res = await fetch('/api/stripe/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tier }),
    });
    const body = await res.json();
    setLoadingTier(null);
    if (body.url) window.location.href = body.url;
  }

  async function handleManage() {
    setLoadingPortal(true);
    const res = await fetch('/api/stripe/portal', { method: 'POST' });
    const body = await res.json();
    setLoadingPortal(false);
    if (body.url) window.location.href = body.url;
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        {offeredPlans(paidOpen).map((tier) => {
          const isCurrent = tier.id === plan;
          return (
            <PlanCard
              key={tier.id}
              name={tier.name}
              price={tier.price}
              features={tier.features}
              current={isCurrent}
              soon={!paidOpen && tier.price > 0}
            >
              {paidOpen && !isCurrent && tier.id !== 'free' && (
                <Button variant="accent" size="sm" className="mt-4 w-full" onClick={() => handleUpgrade(tier.id)} disabled={loadingTier !== null}>
                  {loadingTier === tier.id && <Loader2 className="h-4 w-4 animate-spin" />}
                  Assinar
                </Button>
              )}
            </PlanCard>
          );
        })}
      </div>

      {paidOpen && plan !== 'free' && (
        <Button variant="outline" onClick={handleManage} disabled={loadingPortal}>
          {loadingPortal ? <Loader2 className="h-4 w-4 animate-spin" /> : <ExternalLink className="h-4 w-4" />}
          Gerenciar assinatura / cancelar
        </Button>
      )}
    </div>
  );
}
