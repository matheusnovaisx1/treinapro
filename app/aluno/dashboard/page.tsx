import Link from 'next/link';
import { Dumbbell, ClipboardList, Camera, ArrowRight, Trophy } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ProgressRing } from '@/components/aluno/progress-ring';
import { PhaseProgress } from '@/components/periodization/phase-progress';
import { EnableNotifications } from '@/components/aluno/enable-notifications';
import { ThemeToggle } from '@/components/theme-toggle';
import { EmptyState } from '@/components/ui/empty-state';
import { CelebrateOnce } from '@/components/celebrate-once';
import { SoundToggle } from '@/components/sound-toggle';
import { DumbbellMascot } from '@/components/ui/mascot';
import { StartWorkoutLabel } from '@/components/aluno/start-workout-label';
import { calculateStreak, dayInBrasilia, plural } from '@/lib/utils';
import { computeAchievements, nextAchievement } from '@/lib/achievements';
import { computeProgress, type MesocycleRow } from '@/lib/periodization';
import { medal } from '@/lib/challenges';

export default async function AlunoDashboardPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profile } = await supabase.from('profiles').select('full_name, personal_id').eq('id', user!.id).single();

  // Quem treina sem personal escolhe e edita o próprio treino.
  const isSolo = !profile?.personal_id;

  const { data: student } = await supabase.from('students').select('id').eq('profile_id', user!.id).single();

  const { data: workout } = student
    ? await supabase
        .from('workouts')
        .select('*')
        .eq('student_id', student.id)
        .eq('is_active', true)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle()
    : { data: null };

  let nextDay: any = null;
  if (workout) {
    const days = (workout.days as any[]) ?? [];
    const { data: lastLog } = await supabase
      .from('workout_logs')
      .select('day_key')
      .eq('workout_id', workout.id)
      .order('completed_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    const lastIndex = lastLog ? days.findIndex((d) => d.key === lastLog.day_key) : -1;
    nextDay = days[(lastIndex + 1) % (days.length || 1)] ?? null;
  }

  const { data: activePlan } = student
    ? await supabase
        .from('training_plans')
        .select('id, mesocycles(ord, focus, planned_weeks, start_date, end_date)')
        .eq('student_id', student.id)
        .eq('status', 'active')
        .maybeSingle()
    : { data: null };

  const planMesos: MesocycleRow[] = (((activePlan as any)?.mesocycles as any[]) ?? []).sort((a, b) => a.ord - b.ord);
  const planProgress = planMesos.length ? computeProgress(planMesos) : null;

  // Desafio ativo + posição do aluno no ranking.
  let activeChallenge: { id: string; name: string } | null = null;
  let myRank: { position: number; score: number } | null = null;
  if (student) {
    const { data: parts } = await supabase
      .from('challenge_participants')
      .select('challenge:challenges(id, name, start_date, end_date)')
      .eq('student_id', student.id);
    const todayStr = new Date().toISOString().slice(0, 10);
    const active = (parts ?? [])
      .map((p: any) => p.challenge)
      .find((c: any) => c && c.start_date <= todayStr && c.end_date >= todayStr);
    if (active) {
      activeChallenge = { id: active.id, name: active.name };
      const { data: board } = await supabase.rpc('challenge_leaderboard', { p_challenge_id: active.id });
      const mine = (board as any[] | null)?.find((r) => r.student_id === student.id);
      if (mine) myRank = { position: Number(mine.place), score: Number(mine.score) };
    }
  }

  const { count: pendingAnamnese } = student
    ? await supabase.from('anamneses').select('id', { count: 'exact', head: true }).eq('student_id', student.id).eq('status', 'pending')
    : { count: 0 };

  const { count: pendingAssessments } = student
    ? await supabase
        .from('assessments')
        .select('id', { count: 'exact', head: true })
        .eq('student_id', student.id)
        .eq('requested', true)
    : { count: 0 };

  const { data: recentLogs } = student
    ? await supabase.from('workout_logs').select('completed_at, loads').eq('student_id', student.id).order('completed_at', { ascending: false }).limit(90)
    : { data: [] as any[] };

  const { count: totalWorkouts } = student
    ? await supabase.from('workout_logs').select('id', { count: 'exact', head: true }).eq('student_id', student.id)
    : { count: 0 };

  const streak = calculateStreak((recentLogs ?? []).map((l) => l.completed_at));

  const trainedToday = !!recentLogs?.[0] && dayInBrasilia(recentLogs[0].completed_at) === dayInBrasilia(new Date());

  // Meta semanal: quantos dias a rotina ativa tem vs. quantos treinos foram
  // concluídos nos últimos 7 dias.
  const weeklyTarget = ((workout?.days as any[]) ?? []).length;
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
  const weeklyCompleted = (recentLogs ?? []).filter((l) => new Date(l.completed_at) >= sevenDaysAgo).length;
  const weeklyPercent = weeklyTarget > 0 ? (weeklyCompleted / weeklyTarget) * 100 : 0;
  const goalMet = weeklyTarget > 0 && weeklyCompleted >= weeklyTarget;

  // Id da semana (segunda-feira) para celebrar a meta só uma vez por semana.
  const monday = new Date();
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const weekId = monday.toISOString().slice(0, 10);

  // Nº de exercícios distintos com carga registrada (dimensão de conquistas).
  const recordExerciseIds = new Set<string>();
  for (const l of recentLogs ?? []) {
    const loads = ((l as any).loads as Record<string, { weight?: string }>) ?? {};
    for (const [exId, v] of Object.entries(loads)) {
      const wt = parseFloat(String(v?.weight ?? '').replace(',', '.'));
      if (!isNaN(wt) && wt > 0) recordExerciseIds.add(exId);
    }
  }
  const recordsCount = recordExerciseIds.size;

  const achievements = computeAchievements(streak, totalWorkouts ?? 0, recordsCount);
  const upNext = nextAchievement(streak, totalWorkouts ?? 0, recordsCount);

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-bold">Olá, {profile?.full_name?.split(' ')[0] ?? 'aluno'} 💪</h1>
          <p className="text-sm text-muted-foreground">{trainedToday ? 'Treino de hoje feito. Mandou bem!' : 'Vamos treinar hoje?'}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {streak > 0 && (
            <Badge variant="fire" className="gap-1 whitespace-nowrap text-sm" aria-label={`Sequência de ${plural(streak, 'dia')}`}>
              <span className="tp-flame">🔥</span> {plural(streak, 'dia')}
            </Badge>
          )}
          <SoundToggle compact />
          <ThemeToggle compact />
        </div>
      </div>

      <EnableNotifications />

      {planProgress && <PhaseProgress progress={planProgress} />}

      {activeChallenge && (
        <Link href="/aluno/desafios" className="tp-tap block">
          <Card className="transition-colors hover:border-accent">
            <CardContent className="flex items-center gap-3 p-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-gold/15 text-2xl">
                {myRank ? (medal(myRank.position) ?? '🏆') : '🏆'}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Desafio ativo</p>
                <p className="truncate font-display font-semibold">{activeChallenge.name}</p>
                {myRank && (
                  <p className="text-sm text-muted-foreground">
                    Você está em {myRank.position}º · {myRank.score} treino{myRank.score === 1 ? '' : 's'}
                  </p>
                )}
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
            </CardContent>
          </Card>
        </Link>
      )}

      {goalMet && (
        <>
        <CelebrateOnce id={`goal-${weekId}`} />
        <Card className="border-none bg-gradient-to-br from-gold to-[hsl(38_96%_46%)] shadow-[0_5px_0_0_hsl(var(--gold-shadow))]">
          <CardContent className="flex items-center gap-3 p-5">
            <Trophy className="h-8 w-8 shrink-0 text-gold-foreground" />
            <div>
              <p className="font-display font-bold text-gold-foreground">Meta da semana batida! 🎉</p>
              <p className="text-sm text-gold-foreground/80">
                {weeklyCompleted} de {weeklyTarget} treinos concluídos. Continue assim!
              </p>
            </div>
          </CardContent>
        </Card>
        </>
      )}

      {workout && nextDay ? (
        <Card className="relative overflow-hidden border-none bg-gradient-to-br from-primary to-[hsl(222_18%_12%)] text-primary-foreground shadow-[0_10px_30px_-12px_hsl(var(--accent)/0.5)]">
          <div
            aria-hidden
            className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-accent/20 blur-3xl"
          />
          <CardContent className="relative flex flex-col gap-5 p-6 sm:flex-row sm:items-center">
            {weeklyTarget > 0 && (
              <ProgressRing
                percent={weeklyPercent}
                label={`${weeklyCompleted}/${weeklyTarget}`}
                color={goalMet ? 'hsl(var(--gold))' : 'hsl(var(--success))'}
              />
            )}
            <div className="flex-1 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-white/70">{trainedToday ? 'Próximo treino' : 'Treino de hoje'}</span>
                <Badge variant="accent">{nextDay.key}</Badge>
              </div>
              <div>
                <h2 className="font-display text-2xl font-bold">{nextDay.label}</h2>
                <p className="text-sm text-white/70">{plural((nextDay.exercises ?? []).length, 'exercício')} · {workout.name}</p>
              </div>
              <Button size="lg" variant="accent" asChild>
                <Link href={`/aluno/treinos/${workout.id}?day=${nextDay.key}`}>
                  <StartWorkoutLabel studentId={student!.id} workoutId={workout.id} dayKey={nextDay.key}>
                    {trainedToday ? 'Ver próximo treino' : 'Ver treino de hoje'}
                  </StartWorkoutLabel>{' '}
                  <ArrowRight className="h-5 w-5" />
                </Link>
              </Button>
              {isSolo && (
                <Link href="/aluno/rotina" className="block text-sm font-medium text-white/70 underline-offset-4 hover:underline">
                  Trocar ou editar meu treino
                </Link>
              )}
            </div>
          </CardContent>
        </Card>
      ) : isSolo ? (
        <EmptyState
          illustration={<DumbbellMascot />}
          title="Escolha seu primeiro treino"
          description="Comece com um treino pronto, em casa ou na academia, ou monte o seu."
        >
          <Button variant="accent" size="lg" asChild>
            <Link href="/aluno/rotina">
              Escolher meu treino <ArrowRight className="h-5 w-5" />
            </Link>
          </Button>
        </EmptyState>
      ) : (
        <EmptyState
          illustration={<DumbbellMascot />}
          title="Seu treino está a caminho"
          description="Seu personal ainda não criou uma rotina ativa. Assim que criar, ela aparece aqui."
        />
      )}

      {(!!pendingAnamnese || !!pendingAssessments) && (
        <div className="grid gap-4 sm:grid-cols-2">
          {!!pendingAnamnese && (
            <Card>
              <CardContent className="flex items-center justify-between gap-3 p-5">
                <div className="flex items-center gap-3">
                  <ClipboardList className="h-5 w-5 text-accent" />
                  <div>
                    <p className="font-medium">Anamnese pendente</p>
                    <p className="text-xs text-muted-foreground">Seu personal está aguardando suas respostas.</p>
                  </div>
                </div>
                <Button size="sm" variant="outline" asChild>
                  <Link href="/aluno/anamnese">
                    Preencher <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              </CardContent>
            </Card>
          )}
          {!!pendingAssessments && (
            <Card>
              <CardContent className="flex items-center justify-between gap-3 p-5">
                <div className="flex items-center gap-3">
                  <Camera className="h-5 w-5 text-accent" />
                  <div>
                    <p className="font-medium">Avaliação solicitada</p>
                    <p className="text-xs text-muted-foreground">Envie suas fotos ou medidas.</p>
                  </div>
                </div>
                <Button size="sm" variant="outline" asChild>
                  <Link href="/aluno/avaliacoes">
                    Enviar <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Trophy className="h-4 w-4 text-gold" /> Conquistas
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {achievements.length ? (
            <div className="flex flex-wrap gap-2">
              {achievements.map((a) => (
                <Badge key={a.id} variant="gold">
                  {a.emoji} {a.label}
                </Badge>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Complete treinos para desbloquear suas primeiras conquistas.</p>
          )}
          {upNext && (
            <p className="text-xs text-muted-foreground">
              Próxima: {upNext.emoji} {upNext.label} — faltam {upNext.remaining}
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Dumbbell className="h-4 w-4" /> Seu histórico
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Button variant="ghost" asChild>
            <Link href="/aluno/treinos">
              Ver treinos concluídos e evolução <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
