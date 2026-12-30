import { cookies } from 'next/headers';
import Link from 'next/link';
import { ArrowRight, Camera, ClipboardList, Dumbbell, Flame, MessageSquare, Swords, UserSearch } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { Button } from '@/components/ui/button';
import { LinkNoticeCard } from '@/components/link-notice-card';
import { LinkCard } from '@/components/link-card';
import { AchievementShelf } from '@/components/aluno/achievement-shelf';
import { WeekStrip } from '@/components/aluno/week-strip';
import { heroButton, WorkoutHero } from '@/components/aluno/workout-hero';
import { PhaseProgress } from '@/components/periodization/phase-progress';
import { OvertakenCard } from '@/components/rank/overtaken-card';
import { ProfileNotice } from '@/components/rank/profile-notice';
import { RankHomeCard } from '@/components/rank/rank-home-card';
import { EnableNotifications } from '@/components/aluno/enable-notifications';
import { EmptyState } from '@/components/ui/empty-state';
import { CelebrateOnce } from '@/components/celebrate-once';
import { DumbbellMascot } from '@/components/ui/mascot';
import { StartWorkoutLabel } from '@/components/aluno/start-workout-label';
import { computeStreak, trainedDays } from '@/lib/streak';
import { isPendingAssessment } from '@/lib/assessments';
import { splitWorkouts } from '@/lib/workouts';
import { currentWeek, dayInBrasilia, plural } from '@/lib/utils';
import { computeAchievements, nextAchievement } from '@/lib/achievements';
import { computeProgress, type MesocycleRow } from '@/lib/periodization';
import { GROUP_COOKIE, GROUP_KINDS, groupMessage } from '@/lib/groups';
import { daysLeftInWeek, FRIEND_COOKIE, isFriendCode, joinedBeforeProfile, season } from '@/lib/rank';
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

  const { data: activeWorkouts } = student
    ? await supabase
        .from('workouts')
        .select('*')
        .eq('student_id', student.id)
        .eq('is_active', true)
        .order('created_at', { ascending: false })
    : { data: null };
  const { routine: workout, extras } = splitWorkouts(activeWorkouts ?? []);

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
    const todayStr = dayInBrasilia(new Date());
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

  const { data: requestedAssessments } = student
    ? await supabase.from('assessments').select('requested, data, images').eq('student_id', student.id).eq('requested', true)
    : { data: null };
  const pendingAssessments = (requestedAssessments ?? []).filter(isPendingAssessment).length;

  const { data: recentLogs } = student
    ? await supabase.from('workout_logs').select('completed_at, loads').eq('student_id', student.id).order('completed_at', { ascending: false }).limit(90)
    : { data: [] as any[] };

  const { count: totalWorkouts } = student
    ? await supabase.from('workout_logs').select('id', { count: 'exact', head: true }).eq('student_id', student.id)
    : { count: 0 };

  // Sequência: treinos concluídos no app e dias que valeram ponto no rank.
  const [{ data: logDates }, { data: measured }, { data: manual }] = await Promise.all([
    student
      ? supabase.from('workout_logs').select('completed_at').eq('student_id', student.id).order('completed_at', { ascending: false }).limit(1000)
      : { data: null },
    supabase.from('rank_activities').select('started_at, ended_at').eq('profile_id', user!.id).order('started_at', { ascending: false }).limit(1000),
    supabase.from('rank_manual_activities').select('day, minutes').eq('profile_id', user!.id).order('day', { ascending: false }).limit(1000),
  ]);
  const activeDays = trainedDays(logDates, measured, manual);
  const streak = computeStreak(activeDays);
  const { trainedToday } = streak;

  // Meta da semana: um treino para cada dia da rotina ativa.
  const weeklyTarget = ((workout?.days as any[]) ?? []).length;
  const week = currentWeek((recentLogs ?? []).map((l) => l.completed_at));
  const goalMet = weeklyTarget > 0 && week.workouts >= weeklyTarget;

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

  const achievements = computeAchievements(streak.best, totalWorkouts ?? 0, recordsCount);
  const upNext = nextAchievement(streak.best, totalWorkouts ?? 0, recordsCount, streak.current);

  // Os três primeiros do mês mais a própria pessoa e quem ela precisa passar.
  const jar = await cookies();
  const groupCode = jar.get(GROUP_COOKIE)?.value;
  const friendCode = jar.get(FRIEND_COOKIE)?.value;
  const [{ data: rankRows }, { data: rankMe }, { data: rankAlerts }, { data: groups }, { data: groupInvites }, { data: friendInvites }, { data: linkNotices }, { count: unread }, { data: contacts }, { data: personals }] =
    await Promise.all([
      supabase.rpc('rank_board_rows', { p_season: season(), p_limit: 3 }),
      supabase.from('rank_participants').select('consent_at').eq('profile_id', user!.id).maybeSingle(),
      supabase.rpc('rank_alerts'),
      supabase.rpc('rank_groups_mine'),
      isFriendCode(groupCode) ? supabase.rpc('rank_group_preview', { p_code: groupCode }) : { data: null },
      isFriendCode(friendCode) ? supabase.rpc('rank_friend_preview', { p_code: friendCode }) : { data: null },
      supabase.rpc('link_notices_mine'),
      profile?.personal_id
        ? supabase
            .from('messages')
            .select('id', { count: 'exact', head: true })
            .eq('receiver_id', user!.id)
            .eq('sender_id', profile.personal_id)
            .is('read_at', null)
        : { count: 0 },
      isSolo ? supabase.rpc('contact_requests_mine') : { data: null },
      isSolo ? supabase.rpc('personal_directory', {}) : { data: null },
    ]);
  const rankCard = <RankHomeCard rows={rankRows} joined={!!rankMe} />;
  const groupInvite = groupInvites?.find((g) => !g.id);
  const friendInvite = friendInvites?.find((i) => i.status === 'nenhum' || i.status === 'recebido');
  const accepted = contacts?.find((c) => c.invite_token);
  // Quem está no rank e não tem treino veio pelo rank: ele aparece primeiro.
  const rankFirst = !!rankMe && !workout;

  return (
    <div className="space-y-4">
      {goalMet && <CelebrateOnce id={`goal-${week.days[0].date}`} />}

      <header className="flex items-start justify-between gap-3 pb-1">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-bold">Olá, {profile?.full_name?.split(' ')[0] ?? 'aluno'}</h1>
          <p className="text-muted-foreground">
            {trainedToday ? 'Treino de hoje feito. Mandou bem!' : streak.shouldRest ? 'Hoje pode ser dia de descanso.' : 'Bora treinar hoje?'}
          </p>
        </div>
        {streak.current > 0 && (
          <p
            className="flex shrink-0 items-center gap-1.5 rounded-full border bg-card py-1.5 pl-2.5 pr-3.5 font-display text-lg font-extrabold"
            aria-label={`Sequência de ${plural(streak.current, 'dia')}`}
          >
            <Flame className="tp-flame h-5 w-5 fill-accent text-accent" /> {streak.current}
          </p>
        )}
      </header>

      <LinkNoticeCard notices={isSolo ? (linkNotices ?? []) : []} to="aluno" />

      {accepted && (
        <LinkCard
          href="/aluno/personais"
          tone="gold"
          icon={<UserSearch className="h-5 w-5" />}
          title="Seu pedido foi aceito"
          text={`${accepted.personal_name} quer treinar você. Toque para confirmar.`}
        />
      )}

      {!!unread && (
        <LinkCard
          href="/aluno/chat"
          icon={<MessageSquare className="h-5 w-5" />}
          title={unread === 1 ? 'Nova mensagem' : `${unread} mensagens novas`}
          text="Do seu personal. Toque para ler e responder."
        />
      )}

      {groupInvite && (
        <LinkCard
          href="/aluno/grupos"
          tone="gold"
          icon={<span className="text-2xl">{GROUP_KINDS[groupInvite.kind].emoji}</span>}
          title="Convite de grupo"
          text={`${groupInvite.owner_name} chamou você para ${groupInvite.name}. Toque para responder.`}
        />
      )}

      {friendInvite && (
        <LinkCard
          href="/aluno/rank?aba=amigos"
          tone="gold"
          icon={<Swords className="h-5 w-5" />}
          title={`${friendInvite.display_name} desafiou você`}
          text="Toque para responder e ver quem treina mais."
        />
      )}

      <OvertakenCard alerts={rankAlerts ?? []} />

      <ProfileNotice show={!!rankMe && joinedBeforeProfile(rankMe.consent_at)} />

      {rankFirst && rankCard}

      {workout && nextDay ? (
        <WorkoutHero
          eyebrow={trainedToday ? 'Próximo treino' : 'Treino de hoje'}
          dayKey={nextDay.key}
          title={nextDay.label}
          detail={`${plural((nextDay.exercises ?? []).length, 'exercício')}, ${workout.name}`}
        >
          <Button className={heroButton} asChild>
            <Link href={`/aluno/treinos/${workout.id}?day=${encodeURIComponent(nextDay.key)}`}>
              <StartWorkoutLabel studentId={student!.id} workoutId={workout.id} dayKey={nextDay.key}>
                {trainedToday ? 'Ver próximo treino' : 'Ver treino de hoje'}
              </StartWorkoutLabel>{' '}
              <ArrowRight className="h-5 w-5" />
            </Link>
          </Button>
          {isSolo && (
            <Link href="/aluno/rotina" className="mt-4 block text-sm font-bold underline underline-offset-4">
              Trocar ou editar meu treino
            </Link>
          )}
        </WorkoutHero>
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
          description="Assim que seu personal montar o treino, ele aparece aqui."
        >
          <Button variant="outline" asChild>
            <Link href="/aluno/chat">Falar com meu personal</Link>
          </Button>
        </EmptyState>
      )}

      {!!pendingAnamnese && (
        <LinkCard
          href="/aluno/anamnese"
          icon={<ClipboardList className="h-5 w-5" />}
          title="Conte sobre sua saúde"
          text="Seu personal espera suas respostas para montar um treino seguro."
        />
      )}
      {!!pendingAssessments && (
        <LinkCard
          href="/aluno/avaliacoes"
          icon={<Camera className="h-5 w-5" />}
          title="Envie sua avaliação"
          text="Seu personal pediu suas fotos ou medidas."
        />
      )}

      {!!extras.length && (
        <LinkCard
          href="/aluno/treinos"
          icon={<Dumbbell className="h-5 w-5" />}
          title={extras.length === 1 ? extras[0].name : `${extras.length} treinos extras`}
          text={extras.length === 1 ? 'Treino extra, para fazer quando quiser.' : extras.map((w) => w.name).join(', ')}
        />
      )}

      <WeekStrip week={week} target={weeklyTarget} streak={streak} activeDays={activeDays} />

      {!rankFirst && rankCard}

      {!!personals?.length && !accepted && (
        <LinkCard
          href="/aluno/personais"
          icon={<UserSearch className="h-5 w-5" />}
          title="Quer um personal?"
          text="Veja quem atende na sua região e peça contato."
        />
      )}

      {groups?.slice(0, 2).map((g) => (
        <LinkCard
          key={g.id}
          href={`/aluno/grupos/${g.id}`}
          icon={<span className="text-2xl">{GROUP_KINDS[g.kind].emoji}</span>}
          title={g.name}
          text={`${g.team_days} de ${plural(g.team_goal, 'treino')} na semana. ${groupMessage(g, daysLeftInWeek())}`}
        />
      ))}

      {activeChallenge && (
        <LinkCard
          href="/aluno/desafios"
          tone="gold"
          icon={<span className="text-xl">{(myRank && medal(myRank.position)) || '🏆'}</span>}
          title={activeChallenge.name}
          text={
            myRank
              ? `Você está em ${myRank.position}º, com ${plural(myRank.score, 'treino')}`
              : 'Desafio em andamento'
          }
        />
      )}

      {planProgress && <PhaseProgress progress={planProgress} />}

      <AchievementShelf achievements={achievements} next={upNext} />

      <EnableNotifications />
    </div>
  );
}
