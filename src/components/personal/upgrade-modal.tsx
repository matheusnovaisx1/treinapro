'use client';

import { useState } from 'react';
import { Crown, Loader2 } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { PlanCard } from '@/components/plan-card';
import { offeredPlans } from '@/lib/plan-offer';
import type { PlanId } from '@/lib/plans';

export function UpgradeModal({
  open,
  onOpenChange,
  currentPlan = 'free',
  paidOpen,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  currentPlan?: PlanId;
  paidOpen: boolean;
}) {
  const [loadingTier, setLoadingTier] = useState<PlanId | null>(null);

  // Mostra apenas os planos pagos acima do plano atual do personal.
  const options = offeredPlans(paidOpen).filter((p) => p.id !== 'free' && p.id !== currentPlan);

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

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-accent/10 text-accent">
            <Crown className="h-5 w-5" />
          </div>
          <DialogTitle className="text-center">Você atingiu o limite do seu plano</DialogTitle>
          <DialogDescription className="text-center">
            {paidOpen
              ? 'Escolha um plano com mais espaço para continuar cadastrando alunos.'
              : 'Os planos com mais alunos ainda não abriram. Eles chegam em breve, com estes preços.'}
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 sm:grid-cols-2">
          {options.map((plan) => (
            <PlanCard key={plan.id} name={plan.name} price={plan.price} features={plan.features.slice(0, 3)} soon={!paidOpen}>
              {paidOpen && (
                <Button
                  variant="accent"
                  size="sm"
                  className="mt-4 w-full"
                  onClick={() => handleUpgrade(plan.id)}
                  disabled={loadingTier !== null}
                >
                  {loadingTier === plan.id && <Loader2 className="h-4 w-4 animate-spin" />}
                  Assinar {plan.name}
                </Button>
              )}
            </PlanCard>
          ))}
        </div>

        <Button variant="ghost" onClick={() => onOpenChange(false)}>
          {paidOpen ? 'Agora não' : 'Entendi'}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
