'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { HeartPulse, Loader2, RefreshCw } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { collectActivities } from '@/lib/health';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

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
  // Avisa os amigos que esta pessoa acabou de passar. Se falhar, o aviso ainda aparece no app deles.
  if (data) fetch('/api/rank/avisos', { method: 'POST', keepalive: true }).catch(() => {});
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
export function HealthConnect({ userId, consented }: { userId: string; consented: boolean }) {
  const router = useRouter();
  const [state, setState] = useState<'loading' | 'unsupported' | 'off' | 'on'>('loading');
  const [busy, setBusy] = useState(false);
  const [askOpen, setAskOpen] = useState(false);

  useEffect(() => {
    loadHealth()
      .then((native) => setState(!native ? 'unsupported' : consented && localStorage.getItem(storageKey(userId)) ? 'on' : 'off'))
      .catch(() => setState('unsupported'));
  }, [userId, consented]);

  const connect = useCallback(async () => {
    setBusy(true);
    try {
      const native = await loadHealth();
      if (!native) return;
      if (state === 'off') {
        const { error } = await createClient().rpc('rank_health_consent', { p_accept: true });
        if (error) throw error;
        setAskOpen(false);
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

  async function disconnect() {
    setBusy(true);
    const { error } = await createClient().rpc('rank_health_consent', { p_accept: false });
    setBusy(false);
    if (error) {
      toast.error('Não foi possível desligar. Tente de novo.');
      return;
    }
    localStorage.removeItem(storageKey(userId));
    setState('off');
    toast.success('App Saúde desligado. Nenhum treino novo será enviado.');
    router.refresh();
  }

  if (state === 'loading') return null;
  if (state === 'unsupported') {
    return (
      <div>
        <p className="flex items-center gap-2 font-bold">
          <HeartPulse className="h-4 w-4 shrink-0 text-accent" />
          {consented ? 'App Saúde ligado no seu iPhone' : 'Os pontos são contados pelo app do iPhone'}
        </p>
        <p className="text-sm text-muted-foreground">
          {consented
            ? 'Abra o app no iPhone para enviar os treinos novos. Os pontos aparecem aqui também.'
            : 'O navegador não consegue ler o app Saúde. No app do iPhone, que ainda está em teste, entre com esta mesma conta e ligue o Saúde. Os pontos aparecem aqui também.'}
        </p>
      </div>
    );
  }
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="flex items-center gap-2 font-bold">
          <HeartPulse className="h-4 w-4 text-accent" /> App Saúde {state === 'on' && 'ligado'}
        </p>
        {state === 'off' && <p className="text-sm text-muted-foreground">Ligue para somar pontos automaticamente.</p>}
        {state === 'on' && (
          <button type="button" onClick={disconnect} disabled={busy} className="py-1 text-sm text-muted-foreground underline">
            Desligar
          </button>
        )}
      </div>
      <Button variant={state === 'on' ? 'outline' : 'accent'} onClick={state === 'on' ? connect : () => setAskOpen(true)} disabled={busy}>
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
        {state === 'on' ? 'Atualizar' : 'Ligar'}
      </Button>

      <Dialog open={askOpen} onOpenChange={setAskOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Usar seus dados de saúde?</DialogTitle>
            <DialogDescription>
              O TreinaPro vai ler seus passos, treinos e batimentos no app Saúde para calcular seus pontos no rank. Só o
              tipo, o início e o fim de cada treino são enviados. Passos e batimentos não saem do celular. Você pode
              desligar quando quiser.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setAskOpen(false)}>
              Agora não
            </Button>
            <Button variant="accent" onClick={connect} disabled={busy}>
              Concordo e quero ligar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
