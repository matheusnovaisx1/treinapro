'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { HeartPulse, Loader2, RefreshCw } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { collectActivities } from '@/lib/health';
import { Button } from '@/components/ui/button';

// Lembra, neste aparelho, que esta conta ligou o app Saúde. É por conta para que
// outra pessoa que entre no mesmo celular não envie os treinos do dono.
const storageKey = (userId: string) => `rank-health:${userId}`;

async function loadHealth() {
  const { Capacitor } = await import('@capacitor/core');
  // Android fica para quando existir o app; os identificadores de origem são outros.
  if (Capacitor.getPlatform() !== 'ios' || !Capacitor.isPluginAvailable('Health')) return null;
  const { Health } = await import('@capgo/capacitor-health');
  // Um proxy do Capacitor tem "then"; embrulhar evita que o await o trate como promessa.
  return { Health };
}

async function syncNow(): Promise<number> {
  const native = await loadHealth();
  if (!native) return 0;
  const items = await collectActivities(native.Health);
  if (!items.length) return 0;
  const { data, error } = await createClient().rpc('rank_sync', { p_items: items.slice(-500) });
  if (error) throw error;
  return data ?? 0;
}

/** Envia os treinos novos sempre que o app é aberto ou volta para a frente. */
export function HealthAutoSync({ userId }: { userId: string }) {
  const router = useRouter();

  useEffect(() => {
    let running = false;
    async function run() {
      if (running || document.visibilityState !== 'visible' || !localStorage.getItem(storageKey(userId))) return;
      running = true;
      try {
        if (await syncNow()) router.refresh();
      } catch (err) {
        console.error('Falha ao enviar treinos para o rank:', err);
      } finally {
        running = false;
      }
    }
    run();
    document.addEventListener('visibilitychange', run);
    return () => document.removeEventListener('visibilitychange', run);
  }, [userId, router]);

  return null;
}

/** Botão para ligar o app Saúde e mandar os treinos na hora. */
export function HealthConnect({ userId }: { userId: string }) {
  const router = useRouter();
  const [state, setState] = useState<'loading' | 'unsupported' | 'off' | 'on'>('loading');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    loadHealth()
      .then((native) => setState(!native ? 'unsupported' : localStorage.getItem(storageKey(userId)) ? 'on' : 'off'))
      .catch(() => setState('unsupported'));
  }, [userId]);

  const connect = useCallback(async () => {
    setBusy(true);
    try {
      const native = await loadHealth();
      if (!native) return;
      if (state === 'off') {
        await native.Health.requestAuthorization({ read: ['steps', 'heartRate', 'workouts'] });
        localStorage.setItem(storageKey(userId), '1');
        setState('on');
      }
      const added = await syncNow();
      if (added) toast.success(added === 1 ? '1 atividade nova no rank!' : `${added} atividades novas no rank!`);
      else toast.info('Nenhuma atividade nova. Só vale o que foi registrado depois que você entrou no rank.');
      router.refresh();
    } catch {
      toast.error('Não foi possível ler o app Saúde. Confira a permissão em Ajustes > Saúde > Acesso a Dados.');
    } finally {
      setBusy(false);
    }
  }, [router, state, userId]);

  if (state === 'loading') return null;
  if (state === 'unsupported') {
    return (
      <p className="text-sm text-muted-foreground">
        Os pontos vêm do app Saúde do iPhone. Abra o TreinaPro pelo aplicativo no iPhone para ligar.
      </p>
    );
  }
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="flex items-center gap-2 font-medium">
          <HeartPulse className="h-4 w-4 text-accent" /> App Saúde {state === 'on' && 'ligado'}
        </p>
        <p className="text-sm text-muted-foreground">
          {state === 'on' ? 'Seus treinos entram sozinhos quando você abre o app.' : 'Ligue para somar pontos automaticamente.'}
        </p>
      </div>
      <Button variant={state === 'on' ? 'outline' : 'accent'} onClick={connect} disabled={busy}>
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
        {state === 'on' ? 'Atualizar' : 'Ligar'}
      </Button>
    </div>
  );
}
