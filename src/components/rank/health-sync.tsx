'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { ChevronDown, HeartPulse, Loader2, RefreshCw } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import {
  collectActivities,
  MIN_CADENCE,
  MIN_WALK_MINUTES,
  readCompletedWorkoutMetrics,
  type CompletedWorkoutMetrics,
  type HealthSummary,
  type RankActivity,
} from '@/lib/health';
import { formatPoints, RANK_RULES } from '@/lib/rank';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

// Lembra, neste aparelho, o que esta conta respondeu sobre o app Saúde. É por conta
// para que outra pessoa que entre no mesmo celular não envie os treinos do dono.
//   vazio   = ainda não perguntamos
//   'off'   = não quis agora, ou desligou: não perguntar de novo ao abrir
//   'aceito' = aceitou antes de entrar no rank; o aceite é gravado quando entrar
//   '1'     = ligado
const storageKey = (userId: string) => `rank-health:${userId}`;

const HEALTH_TEXT =
  'O TreinaPro lê seus passos, treinos e batimentos para calcular os pontos do rank. Calorias ativas, tempo de exercício e distância são lidos para mostrar o resumo do dia. Só o tipo, o início e o fim de cada treino são enviados ao rank; os outros dados ficam no celular. Você pode desligar quando quiser.';

async function loadHealth() {
  const { Capacitor } = await import('@capacitor/core');
  // Android fica para quando existir o app; os identificadores de origem são outros.
  if (Capacitor.getPlatform() !== 'ios' || !Capacitor.isPluginAvailable('Health')) return null;
  const { Health } = await import('@capgo/capacitor-health');
  // Um proxy do Capacitor tem "then"; embrulhar evita que o await o trate como promessa.
  return { Health };
}

type SyncResult = { added: number; valid: number; summary: HealthSummary };

async function syncNow(requestPermissions = false, extraItems: RankActivity[] = []): Promise<SyncResult | null> {
  const native = await loadHealth();
  if (!native) return null;
  if (requestPermissions) {
    await native.Health.requestAuthorization({ read: ['steps', 'heartRate', 'workouts', 'calories', 'exerciseTime', 'distance'] });
  }
  const { activities, summary } = await collectActivities(native.Health);
  const keyOf = (item: RankActivity) => `${item.kind}:${item.start}:${item.end}`;
  const uniqueItems = new Map(activities.map((item) => [keyOf(item), item] as const));
  for (const item of extraItems) {
    const key = keyOf(item);
    uniqueItems.delete(key);
    uniqueItems.set(key, item);
  }
  const items = [...uniqueItems.values()];
  if (!items.length) return { added: 0, valid: 0, summary };
  const { data, error } = await createClient().rpc('rank_sync', { p_items: items.slice(-500) });
  if (error) throw error;
  // Avisa os amigos que esta pessoa acabou de passar. Se falhar, o aviso ainda aparece no app deles.
  if (data) fetch('/api/rank/avisos', { method: 'POST', keepalive: true }).catch(() => {});
  return { added: data ?? 0, valid: items.length, summary };
}

export async function syncCompletedWorkout(
  userId: string,
  startedAt: number,
  endedAt: number,
  consented: boolean
): Promise<{ metrics: CompletedWorkoutMetrics | null; added: number } | null> {
  if (!consented || typeof window === 'undefined' || localStorage.getItem(storageKey(userId)) !== '1') return null;

  const native = await loadHealth();
  if (!native) return null;

  let metrics: CompletedWorkoutMetrics | null = null;
  try {
    metrics = await readCompletedWorkoutMetrics(
      native.Health,
      new Date(startedAt).toISOString(),
      new Date(endedAt).toISOString()
    );
  } catch (err) {
    console.error('Falha ao ler as métricas do treino no app Saúde:', err);
  }

  let added = 0;
  try {
    added = (await syncNow(false, metrics ? [metrics.rankActivity] : []))?.added ?? 0;
  } catch (err) {
    console.error('Falha ao atualizar o ranking com o app Saúde:', err);
  }
  return { metrics, added };
}

async function saveConsent(accept: boolean) {
  const { error } = await createClient().rpc('rank_health_consent', { p_accept: accept });
  if (error) throw error;
}

/** Grava o aceite e abre o pedido do iPhone. Só chamar depois que a pessoa concordou. */
async function turnOn(userId: string, joined: boolean) {
  const native = await loadHealth();
  if (!native) return false;
  if (joined) await saveConsent(true);
  await native.Health.requestAuthorization({ read: ['steps', 'heartRate', 'workouts', 'calories', 'exerciseTime', 'distance'] });
  localStorage.setItem(storageKey(userId), joined ? '1' : 'aceito');
  return true;
}

type HealthProps = { userId: string; joined: boolean; consented: boolean };

/** Envia os treinos novos sempre que o app é aberto ou volta para a frente. */
export function HealthAutoSync({ userId, joined, consented }: HealthProps) {
  const router = useRouter();

  useEffect(() => {
    let running = false;
    async function run() {
      const answer = localStorage.getItem(storageKey(userId));
      // Fora do rank nada é lido. Sem o aceite gravado (desligou em outro aparelho), também não.
      const firstTime = answer === 'aceito';
      if (running || document.visibilityState !== 'visible' || !joined || !(firstTime || (answer === '1' && consented))) return;
      running = true;
      try {
        if (firstTime) {
          await saveConsent(true);
          localStorage.setItem(storageKey(userId), '1');
        }
        if ((await syncNow())?.added || firstTime) router.refresh();
      } catch (err) {
        console.error('Falha ao enviar treinos para o rank:', err);
      } finally {
        running = false;
      }
    }
    run();
    document.addEventListener('visibilitychange', run);
    return () => document.removeEventListener('visibilitychange', run);
  }, [userId, joined, consented, router]);

  return null;
}

/**
 * Pergunta uma vez, no Início do app do iPhone, se a pessoa quer ligar o Saúde.
 * A explicação vem antes porque o iPhone só mostra o pedido dele uma vez.
 */
export function HealthWelcome({ userId, joined, consented }: HealthProps) {
  const router = useRouter();
  const onHome = usePathname() === '/aluno/dashboard';
  const [step, setStep] = useState<'hidden' | 'ask' | 'join'>('hidden');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!onHome || localStorage.getItem(storageKey(userId))) return;
    let left = false;
    loadHealth()
      .then((native) => native && !left && setStep('ask'))
      .catch(() => {});
    return () => {
      left = true;
    };
  }, [userId, onHome]);

  async function accept() {
    setBusy(true);
    try {
      await turnOn(userId, joined);
    } catch {
      toast.error('Não foi possível ligar o app Saúde. Tente de novo.');
      setBusy(false);
      return;
    }
    setBusy(false);
    if (!joined) return setStep('join');
    setStep('hidden');
    toast.success('App Saúde ligado. Seus treinos entram no rank quando você abrir o app.');
    // O refresh traz o aceite, e o HealthAutoSync faz a primeira leitura. Se o aceite
    // já existia (app reinstalado), nada muda para ele e a leitura sai daqui.
    if (consented) await syncNow().catch((err) => console.error('Falha ao enviar treinos para o rank:', err));
    router.refresh();
  }

  function close() {
    if (busy) return;
    if (step === 'ask') localStorage.setItem(storageKey(userId), 'off');
    setStep('hidden');
  }

  return (
    <Dialog open={onHome && step !== 'hidden'} onOpenChange={(open) => !open && close()}>
      <DialogContent
        onInteractOutside={(e) => e.preventDefault()}
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          (e.currentTarget as HTMLElement).focus();
        }}
        className="focus:outline-none"
      >
        <DialogHeader>
          <HeartPulse className="mb-1 h-10 w-10 text-accent" aria-hidden />
          <DialogTitle>{step === 'join' ? 'Falta só escolher sua região' : 'Contar seus treinos automaticamente?'}</DialogTitle>
          <DialogDescription>
            {step === 'join' ? 'Entre no rank para os próximos treinos começarem a somar pontos.' : HEALTH_TEXT}
          </DialogDescription>
        </DialogHeader>
        {step === 'ask' && (
          <p className="text-sm text-muted-foreground">
            Na próxima tela, ative todos os itens e toque em Permitir. Se preferir deixar para depois, é só ligar na tela Rank{joined ? '' : ', depois de entrar no rank'}.
          </p>
        )}
        <DialogFooter className="gap-2 sm:space-x-0">
          <Button variant="ghost" onClick={close} disabled={busy}>
            Agora não
          </Button>
          {step === 'join' ? (
            <Button variant="accent" asChild>
              <Link href="/aluno/rank" onClick={() => setStep('hidden')}>
                Entrar no rank
              </Link>
            </Button>
          ) : (
            <Button variant="accent" onClick={accept} disabled={busy}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" />} Concordo e quero ligar
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Botão para ligar o app Saúde e mandar os treinos na hora. */
export function HealthConnect({ userId, consented, showStatus = true }: { userId: string; consented: boolean; showStatus?: boolean }) {
  const router = useRouter();
  const [state, setState] = useState<'loading' | 'unsupported' | 'off' | 'on'>('loading');
  const [busy, setBusy] = useState(false);
  const [askOpen, setAskOpen] = useState(false);
  const [result, setResult] = useState<SyncResult | null>(null);

  useEffect(() => {
    loadHealth()
      .then((native) => setState(!native ? 'unsupported' : consented && localStorage.getItem(storageKey(userId)) === '1' ? 'on' : 'off'))
      .catch(() => setState('unsupported'));
  }, [userId, consented]);

  const connect = useCallback(async () => {
    setBusy(true);
    try {
      if (state === 'off') {
        if (!(await turnOn(userId, true))) return;
        setAskOpen(false);
        setState('on');
      }
      const synced = await syncNow(state === 'on');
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
    localStorage.setItem(storageKey(userId), 'off');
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
          <span className="min-w-0 flex-1">{showStatus ? (consented ? 'App Saúde ligado no seu iPhone' : 'Como contar sem digitar') : 'Sincronizar treinos do app Saúde'}</span>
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
          <HeartPulse className="h-4 w-4 text-accent" /> {showStatus ? <>App Saúde {state === 'on' && 'ligado'}</> : 'Sincronizar treinos'}
        </p>
        {state === 'off' && <p className="text-sm text-muted-foreground">Ligue para somar pontos automaticamente.</p>}
        {state === 'on' && (
          <>
            <button type="button" onClick={disconnect} disabled={busy} className="py-1 text-sm text-muted-foreground underline">
              Desligar
            </button>
            <p className="text-xs text-muted-foreground">
              Atualizar lê calorias ativas, tempo de exercício e distância de hoje. Esses dados ficam no celular.
            </p>
          </>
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
              {HEALTH_TEXT}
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

/** Formata a distância diária em metros ou quilômetros. */
function formatHealthDistance(meters: number): string {
  if (meters >= 1000) return `${new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 }).format(meters / 1000)} km`;
  return `${formatPoints(meters)} m`;
}

/** O que o aparelho registrou e o que faltou para valer. Estes números não são enviados. */
function ReadingResult({ added, valid, summary }: SyncResult) {
  const { steps, longestWalk: walk, workouts, workoutsWithHeartRate, activeCaloriesKcal, exerciseMinutes, distanceMeters } = summary;
  return (
    <div className="w-full space-y-1 rounded-2xl bg-muted px-4 py-3 text-sm" role="status">
      <p className="font-bold">
        {added
          ? `${added === 1 ? 'Entrou 1 atividade nova' : `Entraram ${added} atividades novas`} no rank`
          : valid
            ? 'Nada novo para enviar'
            : 'Ainda não há treino que valha pontos'}
      </p>
      <p>
        Hoje: {formatPoints(activeCaloriesKcal)} kcal gastas · {formatPoints(exerciseMinutes)} min de exercício ·{' '}
        {formatHealthDistance(distanceMeters)} percorridos.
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
