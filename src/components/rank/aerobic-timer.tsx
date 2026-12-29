'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Play, Square } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { formatClock } from '@/lib/workout-format';
import { RANK_RULES } from '@/lib/rank';

// Cronômetro de aeróbico. O relógio da tela é só visual: o tempo que vale é
// medido no banco, então dá para fechar o app e voltar para concluir.
export function AerobicTimer({ initialElapsed }: { initialElapsed: number | null }) {
  const router = useRouter();
  const supabase = createClient();
  const [startAt, setStartAt] = useState<number | null>(null);
  const [elapsed, setElapsed] = useState(initialElapsed ?? 0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setStartAt(initialElapsed === null ? null : Date.now() - initialElapsed * 1000);
  }, [initialElapsed]);

  useEffect(() => {
    if (startAt === null) return;
    const tick = () => setElapsed(Math.max(0, Math.floor((Date.now() - startAt) / 1000)));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [startAt]);

  async function start() {
    setBusy(true);
    const { data, error } = await supabase.rpc('rank_start', { p_kind: 'aerobico' });
    setBusy(false);
    if (error || !data) {
      toast.error('Não foi possível iniciar. Confira sua conexão e tente de novo.');
      return;
    }
    setStartAt(Date.now());
  }

  async function finish() {
    setBusy(true);
    const { data: minutes, error } = await supabase.rpc('rank_finish', { p_kind: 'aerobico' });
    setBusy(false);
    if (error) {
      toast.error('Não foi possível concluir. Seu tempo continua contando, tente de novo.');
      return;
    }
    setStartAt(null);
    if (minutes === null) toast.info('Este treino ficou aberto por mais de 3 horas e não valeu pontos.');
    else if (minutes < RANK_RULES.minMinutes)
      toast.info(`${minutes} min registrados. O dia vale pontos a partir de ${RANK_RULES.minMinutes} min.`);
    else toast.success(`${minutes} min de aeróbico no rank! 🏃`);
    router.refresh();
  }

  return (
    <div className="flex items-center justify-between gap-3">
      <div>
        <p className="font-medium">Aeróbico</p>
        {startAt === null ? (
          <p className="text-sm text-muted-foreground">Corrida, caminhada, bike, natação…</p>
        ) : (
          <p className="font-display text-2xl font-bold tabular-nums text-accent">{formatClock(elapsed)}</p>
        )}
      </div>
      {startAt === null ? (
        <Button variant="accent" onClick={start} disabled={busy}>
          <Play className="h-4 w-4" /> Iniciar
        </Button>
      ) : (
        <Button variant="success" onClick={finish} disabled={busy}>
          <Square className="h-4 w-4" /> Concluir
        </Button>
      )}
    </div>
  );
}
