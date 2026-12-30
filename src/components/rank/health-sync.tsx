'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { ChevronDown, HeartPulse, Loader2, RefreshCw } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { collectActivities, MIN_CADENCE, MIN_WALK_MINUTES, type HealthSummary } from '@/lib/health';
import { formatPoints, RANK_RULES } from '@/lib/rank';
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

type SyncResult = { added: number; valid: number; summary: HealthSummary };

async function syncNow(): Promise<SyncResult | null> {
  const native = await loadHealth();
  if (!native) return null;
  const { activities: items, summary } = await collectActivities(native.Health);
  if (!items.length) return { added: 0, valid: 0, summary };
  const { data, error } = await createClient().rpc('rank_sync', { p_items: items.slice(-500) });
  if (error) throw error;
  // Avisa os amigos que esta pessoa acabou de passar. Se falhar, o aviso ainda aparece no app deles.
  if (data) fetch('/api/rank/avisos', { method: 'POST', keepalive: true }).catch(() => {});
  return { added: data ?? 0, valid: items.length, summary };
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
        if ((await syncNow())?.added) router.refresh();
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
  const [result, setResult] = useState<SyncResult | null>(null);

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
      const synced = await syncNow();
      setResult(synced);
      if (synced?.added) toast.success(synced.added === 1 ? '1 atividade nova no rank!' : `${synced.added} atividades novas no rank!`);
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
    setResult(null);
    toast.success('App Saúde desligado. Nenhum treino novo será enviado.');
    router.refresh();
  }

  if (state === 'loading') return null;
  if (state === 'unsupported') {
    return (
      <details className="group rounded-3xl bg-card px-4">
        <summary className="flex min-h-[3.25rem] cursor-pointer list-none items-center gap-2 text-sm font-bold [&::-webkit-details-marker]:hidden">
          <HeartPulse className="h-4 w-4 shrink-0 text-accent" />
          <span className="min-w-0 flex-1">{consented ? 'App Saúde ligado no seu iPhone' : 'Como contar sem digitar'}</span>
          <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
        </summary>
        <p className="pb-4 text-sm text-muted-foreground">
          {consented
            ? 'Abra o app no iPhone para enviar os treinos novos. Os pontos aparecem aqui também.'
            : 'O navegador não consegue ler o app Saúde. No app do iPhone, que ainda está em teste, entre com esta mesma conta e ligue o Saúde. Os pontos aparecem aqui também.'}
        </p>
      </details>
    );
  }
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-card p-4">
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
      {result && <ReadingResult {...result} />}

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

/** O que o aparelho registrou e o que faltou para valer. Estes números não são enviados. */
function ReadingResult({ added, valid, summary }: SyncResult) {
  const { steps, longestWalk: walk, workouts, workoutsWithHeartRate } = summary;
  return (
    <div className="w-full space-y-1 rounded-2xl bg-muted px-4 py-3 text-sm" role="status">
      <p className="font-bold">
        {added
          ? `${added === 1 ? 'Entrou 1 atividade nova' : `Entraram ${added} atividades novas`} no rank`
          : valid
            ? 'Nada novo para enviar'
            : 'Ainda não há treino que valha pontos'}
      </p>
      {valid > 0 && (
        <p>
          O dia pontua quando soma {RANK_RULES.minMinutes} minutos. Treinos de antes de você entrar no rank não contam.
        </p>
      )}
      {steps === 0 && !workouts ? (
        <p>O app não encontrou nenhum passo nos últimos 7 dias. Confira a permissão em Ajustes &gt; Saúde &gt; Acesso a Dados.</p>
      ) : (
        <>
          <p>Últimos 7 dias: {formatPoints(steps)} passos medidos.</p>
          {walk && (
            <p>
              Caminhada mais longa: {walk.minutes} min, a {walk.cadence} passos por minuto. Vale a partir de {MIN_WALK_MINUTES} min e{' '}
              {MIN_CADENCE} passos por minuto.
            </p>
          )}
          {workouts > 0 && (
            <p>
              Treinos: {workouts}, com batimentos medidos em {workoutsWithHeartRate}. Sem batimentos, não vale.
            </p>
          )}
        </>
      )}
    </div>
  );
}
