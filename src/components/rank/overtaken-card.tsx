'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { createClient } from '@/lib/supabase/client';
import { formatPoints } from '@/lib/rank';

/** Aviso dentro do app de que um amigo passou a pessoa. Some ao fechar ou ao abrir o rank de amigos. */
export function OvertakenCard({ alerts }: { alerts: { display_name: string; gap: number }[] }) {
  const router = useRouter();
  const [hidden, setHidden] = useState(false);
  if (hidden || !alerts.length) return null;

  const [first] = alerts;
  const others = alerts.length - 1;

  async function seen() {
    setHidden(true);
    await createClient().rpc('rank_alerts_seen');
    router.refresh();
  }

  return (
    <section aria-label="Um amigo passou você" className="flex items-start gap-3 rounded-3xl bg-gold p-4 text-gold-foreground">
      <span className="text-3xl" aria-hidden>
        👀
      </span>
      <div className="min-w-0 flex-1">
        <h2 className="font-display text-lg font-extrabold leading-tight">
          {others
            ? `${first.display_name} e mais ${others} ${others === 1 ? 'amigo passaram' : 'amigos passaram'} você`
            : `${first.display_name} passou você`}
        </h2>
        <p className="text-sm font-semibold">
          {first.gap === 1 ? 'Falta 1 ponto' : `Faltam ${formatPoints(first.gap)} pontos`} para dar o troco
          {others ? ` em ${first.display_name}` : ''}.
        </p>
        <Button asChild className="mt-3 h-11 bg-black text-white hover:bg-black/85">
          <Link href="/aluno/rank?aba=amigos" onClick={seen}>
            Ver rank de amigos
          </Link>
        </Button>
      </div>
      <Button
        size="icon"
        variant="ghost"
        className="h-11 w-11 shrink-0 text-gold-foreground hover:bg-black/10 hover:text-gold-foreground"
        aria-label="Fechar aviso"
        onClick={seen}
      >
        <X />
      </Button>
    </section>
  );
}
