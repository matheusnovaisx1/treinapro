'use client';

import { UserPlus } from 'lucide-react';
import { CelebrateOnce } from '@/components/celebrate-once';
import { MedalBadge } from '@/components/rank/medal-badge';
import { shareLink } from '@/components/rank/share-link';
import { Button } from '@/components/ui/button';
import { REFERRAL_DAYS, referralStatus } from '@/lib/rank';

/** Convite para gente nova, com a medalha do mês e quantas pessoas já vieram pelo link. */
export function ReferralCard({
  code,
  referrals,
  season,
  hasMedal,
}: {
  code: string;
  referrals: { waiting: number; trained: number };
  season: string;
  hasMedal: boolean;
}) {
  const status = referralStatus(referrals);
  return (
    <section id="indicar" aria-label="Indique um amigo" className="scroll-mt-20 space-y-4 rounded-3xl bg-card p-5">
      {hasMedal && <CelebrateOnce id={`indicacao-${season}`} />}
      <div className="flex items-center gap-4">
        <MedalBadge kind="indicacao" count={hasMedal ? 1 : 0} small />
        <div className="min-w-0">
          <h2 className="font-display text-xl font-extrabold leading-tight">
            {hasMedal ? 'A medalha deste mês é sua!' : 'Indique um amigo e ganhe uma medalha'}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {hasMedal
              ? 'Mês que vem tem outra. Continue trazendo gente para treinar.'
              : `Ela é sua quando alguém criar a conta pelo seu link e treinar em ${REFERRAL_DAYS} dias diferentes.`}
          </p>
        </div>
      </div>
      {status && <p className="rounded-2xl bg-muted px-4 py-3 text-sm font-semibold">{status}</p>}
      <Button
        size="lg"
        variant="secondary"
        className="w-full"
        onClick={() => shareLink('Estou treinando pelo TreinaPro. Crie sua conta grátis e vem treinar comigo! 💪', `/amigo/${code}`)}
      >
        <UserPlus /> Convidar para o app
      </Button>
    </section>
  );
}
