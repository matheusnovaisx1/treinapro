'use client';

import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Camera, Flame, ImagePlus, Loader2, PartyPopper, Share2, Trophy } from 'lucide-react';
import { notifyServer } from '@/lib/notify-client';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { WorkoutStoryEditor } from '@/components/aluno/workout-story-editor';
import { MANUAL_RULES } from '@/lib/rank';
import { syncCompletedWorkout } from '@/components/rank/health-sync';
import type { CompletedWorkoutMetrics } from '@/lib/health';
import { computeStreak } from '@/lib/streak';
import { dayInBrasilia, plural } from '@/lib/utils';
import { formatDurationLabel } from '@/lib/workout-format';
import { fireConfetti } from '@/lib/confetti';
import { playSuccessChime } from '@/lib/sound';
import { DumbbellMascot } from '@/components/ui/mascot';
import { shareWorkoutImage } from '@/lib/share';
import { storyPhotoProblem } from '@/lib/workout-image';

const pseLabels: Record<number, string> = {
  0: 'Repouso total',
  2: 'Muito leve',
  4: 'Leve',
  6: 'Moderado',
  8: 'Intenso',
  10: 'Esforço máximo',
};

export function PseModal({
  open,
  onOpenChange,
  onSaved,
  workoutId,
  studentId,
  userId,
  dayKey,
  dayLabel,
  exerciseCount,
  performedExercises = [],
  durationSeconds,
  loads,
  records = [],
  activeDays = [],
  canLogInRank = false,
  healthConsented = false,
  sessionStartedAt,
  sessionEndedAt,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onSaved?: () => void;
  workoutId: string;
  studentId: string;
  userId: string;
  dayKey: string;
  dayLabel: string;
  exerciseCount: number;
  performedExercises?: string[];
  durationSeconds?: number;
  loads?: Record<string, { weight?: string; reps?: string }>;
  records?: { name: string; weight: number }[];
  /** Dias já treinados, sem contar este treino. */
  activeDays?: string[];
  /** Está no rank e o registro manual está aberto. */
  canLogInRank?: boolean;
  healthConsented?: boolean;
  sessionStartedAt?: number;
  sessionEndedAt?: number;
}) {
  const router = useRouter();
  const supabase = createClient();
  const [pse, setPse] = useState(5);
  const [comment, setComment] = useState('');
  const [saving, setSaving] = useState(false);
  const [healthMetrics, setHealthMetrics] = useState<CompletedWorkoutMetrics | null>(null);
  const [healthSyncPending, setHealthSyncPending] = useState(false);
  // 'form' = escolher PSE; 'done' = concluído, mostra opção de foto e de compartilhar;
  // 'photo' = prévia do story com a foto.
  const [step, setStep] = useState<'form' | 'done' | 'photo'>('form');
  const [photo, setPhoto] = useState<File | null>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  const galleryInput = useRef<HTMLInputElement>(null);
  const [sharing, setSharing] = useState(false);
  const celebrated = useRef(false);

  // Celebra ao chegar na tela de conclusão (extra se bateu recorde).
  useEffect(() => {
    if (step === 'done' && !celebrated.current) {
      celebrated.current = true;
      fireConfetti();
      playSuccessChime();
      if (records.length > 0) setTimeout(fireConfetti, 500);
    }
  }, [step]); // eslint-disable-line react-hooks/exhaustive-deps

  const streak = computeStreak([...activeDays, dayInBrasilia(new Date())]);

  const minutes = Math.min(Math.round((durationSeconds ?? 0) / 60), MANUAL_RULES.maxMinutes);
  const offerRank = canLogInRank && minutes >= MANUAL_RULES.minMinutes;

  function goToDashboard() {
    onOpenChange(false);
    router.push('/aluno/dashboard');
    router.refresh();
  }

  async function handleSubmit() {
    setSaving(true);
    const { data: log, error } = await supabase.from('workout_logs').insert({
      workout_id: workoutId,
      student_id: studentId,
      day_key: dayKey,
      pse,
      comment: comment || null,
      duration_seconds: durationSeconds && durationSeconds > 0 ? durationSeconds : null,
      loads: loads && Object.keys(loads).length ? loads : {},
    }).select('id').single();
    setSaving(false);

    if (error) {
      toast.error('Não foi possível registrar seu treino', { description: error.message });
      return;
    }

    notifyServer('concluido', [log.id]);
    toast.success('Treino registrado! Bom trabalho 💪');
    onSaved?.();
    setStep('done');

    if (healthConsented && sessionStartedAt && sessionEndedAt) {
      setHealthSyncPending(true);
      void syncCompletedWorkout(userId, sessionStartedAt, sessionEndedAt, healthConsented)
        .then((result) => {
          if (!result) return;
          if (result.metrics) setHealthMetrics(result.metrics);
          if (result.added > 0) toast.success('App Saúde sincronizado. O ranking foi atualizado.');
          if (result.metrics || result.added > 0) router.refresh();
        })
        .catch((err) => console.error('Falha ao sincronizar o treino concluído:', err))
        .finally(() => setHealthSyncPending(false));
    }
  }

  function choosePhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const problem = storyPhotoProblem(file);
    if (problem) {
      toast.error(problem);
      return;
    }
    setPhoto(file);
    setStep('photo');
  }

  async function handleShare() {
    if (sharing) return;
    setSharing(true);
    try {
      const result = await shareWorkoutImage({
        dayLabel,
        exerciseCount: performedExercises.length || exerciseCount,
        exerciseNames: performedExercises,
        pse,
        streak: streak.current,
        durationSeconds,
        records,
      });
      if (result === 'shared') toast.success('Story compartilhado.');
      else if (result === 'downloaded') toast.success('Imagem salva. Abra o Instagram para publicar.');
      else if (result === 'copied') toast.success('Texto do treino copiado para compartilhar.');
      else if (result === 'unsupported') toast.error('Não foi possível preparar o story neste aparelho.');
    } finally {
      setSharing(false);
    }
  }

  // Fechar pelo X/overlay depois de concluído também leva ao início.
  function handleOpenChange(v: boolean) {
    if (!v && step !== 'form') {
      goToDashboard();
      return;
    }
    onOpenChange(v);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        {step === 'form' ? (
          <>
            <DialogHeader>
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-accent/10 text-accent">
                <PartyPopper className="h-5 w-5" />
              </div>
              <DialogTitle className="text-center">Como foi o treino?</DialogTitle>
              <DialogDescription className="text-center">De 0 a 10, quanto foi puxado? Depois é só salvar.</DialogDescription>
            </DialogHeader>

            <div className="space-y-2">
              <input
                type="range"
                min={0}
                max={10}
                step={1}
                value={pse}
                onChange={(e) => setPse(Number(e.target.value))}
                className="w-full accent-accent"
                aria-label="Quanto o treino foi puxado, de 0 a 10"
              />
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>0</span>
                <span className="font-display text-5xl font-extrabold tabular-nums text-accent">{pse}</span>
                <span>10</span>
              </div>
              <p className="text-center text-sm text-muted-foreground">{pseLabels[Math.round(pse / 2) * 2] ?? ''}</p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pse-comment">Comentário (opcional)</Label>
              <textarea
                id="pse-comment"
                className="min-h-[80px] w-full rounded-[0.875rem] border border-input bg-background/40 p-3 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                placeholder="Como você se sentiu hoje?"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
              />
            </div>

            <DialogFooter>
              <Button variant="accent" onClick={handleSubmit} disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Salvar treino
              </Button>
            </DialogFooter>
          </>
        ) : step === 'done' ? (
          <>
            <DialogHeader>
              <div className="tp-celebrate mx-auto">
                <DumbbellMascot size={92} />
              </div>
              <DialogTitle className="text-center">Mandou bem!</DialogTitle>
              <DialogDescription className="text-center">
                Treino registrado. Tire uma foto e veja na hora como fica seu story.
              </DialogDescription>
            </DialogHeader>

            <dl className="grid grid-cols-3 gap-2 text-center">
              {[
                ['Tempo', durationSeconds ? formatDurationLabel(durationSeconds) : '–'],
                ['Exercícios', exerciseCount],
                ['Esforço', `${pse}/10`],
              ].map(([label, value]) => (
                <div key={label} className="flex flex-col-reverse rounded-2xl bg-muted px-1 py-3">
                  <dt className="text-xs text-muted-foreground">{label}</dt>
                  <dd className="font-display text-xl font-extrabold tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>

            {healthSyncPending && (
              <p className="text-center text-xs text-muted-foreground" role="status">
                Buscando os dados do app Saúde e atualizando o ranking…
              </p>
            )}
            {healthMetrics && (
              <div className="space-y-2 rounded-2xl bg-accent/10 p-3">
                <p className="text-center text-sm font-bold">Dados medidos no app Saúde</p>
                <dl className="grid grid-cols-3 gap-2 text-center">
                  <div>
                    <dt className="text-xs text-muted-foreground">Exercício</dt>
                    <dd className="font-display font-extrabold tabular-nums">
                      {formatDurationLabel(healthMetrics.exerciseSeconds)}
                    </dd>
                  </div>
                  {healthMetrics.calories !== null && (
                    <div>
                      <dt className="text-xs text-muted-foreground">Calorias</dt>
                      <dd className="font-display font-extrabold tabular-nums">{healthMetrics.calories} kcal</dd>
                    </div>
                  )}
                  {healthMetrics.steps !== null && (
                    <div>
                      <dt className="text-xs text-muted-foreground">Passos</dt>
                      <dd className="font-display font-extrabold tabular-nums">
                        {healthMetrics.steps.toLocaleString('pt-BR')}
                      </dd>
                    </div>
                  )}
                </dl>
              </div>
            )}

            <div className="flex items-center gap-3 rounded-2xl bg-accent/15 p-3">
              <Flame className="tp-flame h-9 w-9 shrink-0 fill-accent text-accent" aria-hidden />
              <div>
                <p className="font-display text-lg font-extrabold leading-tight">
                  {streak.current === 1 ? 'Sua sequência começou!' : `${plural(streak.current, 'dia')} em sequência`}
                </p>
                <p className="text-sm text-muted-foreground">
                  {streak.shouldRest
                    ? 'Você treina há dias sem folga. Descanse amanhã: a sequência continua.'
                    : streak.current > 1 && streak.current >= streak.best
                      ? 'É o seu recorde!'
                      : 'Até 2 dias de descanso não quebram a sequência.'}
                </p>
              </div>
            </div>

            {records.length > 0 && (
              <div className="rounded-2xl bg-gold/10 p-3">
                <p className="text-center text-sm font-bold text-foreground">🏆 Novo recorde pessoal!</p>
                <ul className="mt-1 space-y-0.5 text-center text-sm">
                  {records.map((r) => (
                    <li key={r.name}>
                      <span className="text-muted-foreground">{r.name}: </span>
                      <span className="font-semibold">{r.weight}kg</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex flex-col gap-2">
              {offerRank && (
                <Button variant="accent" onClick={() => router.push(`/aluno/rank?registrar=${minutes}`)}>
                  <Trophy className="h-4 w-4" /> Contar {minutes} min no rank
                </Button>
              )}
              <input ref={cameraInput} type="file" accept="image/*" capture="environment" onChange={choosePhoto} className="hidden" aria-label="Tirar foto do treino" />
              <input ref={galleryInput} type="file" accept="image/*" onChange={choosePhoto} className="hidden" aria-label="Escolher foto do treino" />
              <div className="grid grid-cols-2 gap-2">
                <Button variant={offerRank ? 'outline' : 'accent'} onClick={() => cameraInput.current?.click()}>
                  <Camera className="h-4 w-4" /> Tirar foto
                </Button>
                <Button variant="outline" onClick={() => galleryInput.current?.click()}>
                  <ImagePlus className="h-4 w-4" /> Escolher foto
                </Button>
              </div>
              <Button variant="outline" onClick={handleShare} disabled={sharing}>
                {sharing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Share2 className="h-4 w-4" />}
                {sharing ? 'Preparando story…' : 'Compartilhar sem foto'}
              </Button>
              <Button variant="ghost" onClick={goToDashboard}>
                Voltar ao início
              </Button>
            </div>
          </>
        ) : (
          <WorkoutStoryEditor
            dayLabel={dayLabel}
            exerciseCount={performedExercises.length || exerciseCount}
            exerciseNames={performedExercises}
            pse={pse}
            durationSeconds={durationSeconds}
            streak={streak.current}
            records={records}
            initialPhoto={photo}
            onBack={() => setStep('done')}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
