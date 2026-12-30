import type { ReactNode } from 'react';
import { cookies } from 'next/headers';
import Link from 'next/link';
import { ArrowRight, Award, CalendarDays, Camera, ChevronDown, ClipboardList, Dumbbell, Flame, MessageSquare, Repeat, Swords, UserSearch } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { Button } from '@/components/ui/button';
import { feeToPay, StudentFeeCard } from '@/components/fee-home-card';
import { LinkNoticeCard } from '@/components/link-notice-card';
import { LinkCard } from '@/components/link-card';
import { LinkList, type LinkListItem } from '@/components/link-list';
import { WeekStrip } from '@/components/aluno/week-strip';
import { heroButton, WorkoutHero } from '@/components/aluno/workout-hero';
import { OvertakenCard } from '@/components/rank/overtaken-card';
import { ProfileNotice } from '@/components/rank/profile-notice';
import { RankHomeCard } from '@/components/rank/rank-home-card';
import { EnableNotifications } from '@/components/aluno/enable-notifications';
import { EmptyState } from '@/components/ui/empty-state';
import { CelebrateOnce } from '@/components/celebrate-once';
import { DumbbellMascot } from '@/components/ui/mascot';
import { StartWorkoutLabel } from '@/components/aluno/start-workout-label';
import { lessonWhen } from '@/lib/lessons';
import { loadProgress } from '@/lib/student-progress';
import { isPendingAssessment } from '@/lib/assessments';
import { splitWorkouts } from '@/lib/workouts';
import { dayInBrasilia, plural } from '@/lib/utils';
import { GROUP_COOKIE, GROUP_KINDS } from '@/lib/groups';
import { FRIEND_COOKIE, isFriendCode, joinedBeforeProfile, season } from '@/lib/rank';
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

  const { streak, activeDays, week, upNext } = await loadProgress(supabase, user!.id, student?.id);
  const { trainedToday } = streak;

  // Meta da semana: um treino para cada dia da rotina ativa.
  const weeklyTarget = ((workout?.days as any[]) ?? []).length;
  const goalMet = weeklyTarget > 0 && week.workouts >= weeklyTarget;

  // Os três primeiros do mês mais a própria pessoa e quem ela precisa passar.
  const jar = await cookies();
  const groupCode = jar.get(GROUP_COOKIE)?.value;
  const friendCode = jar.get(FRIEND_COOKIE)?.value;
  const [{ data: rankRows }, { data: rankMe }, { data: rankAlerts }, { data: groups }, { data: groupInvites }, { data: friendInvites }, { data: linkNotices }, { count: unread }, { data: contacts }, { data: personals }, { data: nextLessons }, { data: fee }] =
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
      student && profile?.personal_id
        ? supabase
            .from('lessons')
            .select('starts_at, status')
            .eq('student_id', student.id)
            .eq('personal_id', profile.personal_id)
            .neq('status', 'cancelada')
            .gt('starts_at', new Date().toISOString())
            .order('starts_at')
            .limit(200)
        : { data: null },
      isSolo ? { data: null } : supabase.rpc('fee_mine'),
    ]);
  const toConfirm = nextLessons?.find((l) => l.status === 'marcada');
  const nextLesson = nextLessons?.find((l) => l.status !== 'marcada');
  const rankCard = <RankHomeCard rows={rankRows} joined={!!rankMe} />;
  const groupInvite = groupInvites?.find((g) => !g.id);
  const friendInvite = friendInvites?.find((i) => i.status === 'nenhum' || i.status === 'recebido');
  // Quem está no rank e não tem treino veio pelo rank: ele aparece primeiro.
  const rankFirst = !!rankMe && !workout;

  // O que pede uma ação, do mais importante para o menos. Só o primeiro fica aberto.
  const notices: ReactNode[] = [];
  if (isSolo && linkNotices?.length) notices.push(<LinkNoticeCard key="vinculo" notices={linkNotices} to="aluno" />);
  const accepted = contacts?.find((c) => c.invite_token);
  if (accepted) {
    notices.push(
      <LinkCard
        key="aceito"
        href="/aluno/personais"
        tone="gold"
        icon={<UserSearch className="h-5 w-5" />}
        title="Seu pedido foi aceito"
        text={`${accepted.personal_name} quer treinar você.`}
      />
    );
  }
  if (pendingAnamnese) {
    notices.push(
      <LinkCard
        key="anamnese"
        href="/aluno/anamnese"
        icon={<ClipboardList className="h-5 w-5" />}
        title="Conte sobre sua saúde"
        text="Seu personal espera suas respostas."
      />
    );
  }
  const toPay = feeToPay(fee);
  if (toPay) notices.push(<StudentFeeCard key="mensalidade" charge={toPay} />);
  if (unread) {
    notices.push(
      <LinkCard
        key="mensagens"
        href="/aluno/chat"
        icon={<MessageSquare className="h-5 w-5" />}
        title={unread === 1 ? 'Nova mensagem' : `${unread} mensagens novas`}
        text="Do seu personal."
      />
    );
  }
  if (toConfirm) {
    notices.push(
      <LinkCard
        key="aula"
        href="/aluno/agenda"
        icon={<CalendarDays className="h-5 w-5" />}
        title={`Aula ${lessonWhen(toConfirm.starts_at)}`}
        text="Toque para confirmar."
      />
    );
  }
  if (pendingAssessments) {
    notices.push(
      <LinkCard
        key="avaliacao"
        href="/aluno/avaliacoes"
        icon={<Camera className="h-5 w-5" />}
        title="Envie sua avaliação"
        text="Seu personal pediu suas fotos ou medidas."
      />
    );
  }
  if (groupInvite) {
    notices.push(
      <LinkCard
        key="grupo"
        href="/aluno/grupos"
        tone="gold"
        icon={<span className="text-2xl">{GROUP_KINDS[groupInvite.kind].emoji}</span>}
        title="Convite de grupo"
        text={`${groupInvite.owner_name} chamou você para ${groupInvite.name}.`}
      />
    );
  }
  if (friendInvite) {
    notices.push(
      <LinkCard
        key="amigo"
        href="/aluno/rank?aba=amigos"
        tone="gold"
        icon={<Swords className="h-5 w-5" />}
        title={`${friendInvite.display_name} desafiou você`}
        text="Toque para responder."
      />
    );
  }
  if (rankAlerts?.length) notices.push(<OvertakenCard key="passou" alerts={rankAlerts} />);
  const [firstNotice, ...otherNotices] = notices;

  const shortcuts: LinkListItem[] = [
    ...(nextLesson
      ? [
          {
            href: '/aluno/agenda',
            icon: <CalendarDays className="h-6 w-6" />,
            title: `Aula ${lessonWhen(nextLesson.starts_at)}`,
            text: nextLesson.status === 'remarcar' ? 'Você pediu para remarcar' : 'Confirmada com seu personal',
          },
        ]
      : []),
    ...(personals?.length && !accepted
      ? [
          {
            href: '/aluno/personais',
            icon: <UserSearch className="h-6 w-6" />,
            title: 'Quer um personal?',
            text: 'Veja quem atende na sua região',
          },
        ]
      : []),
    ...(groups ?? []).slice(0, 2).map((g) => ({
      href: `/aluno/grupos/${g.id}`,
      icon: GROUP_KINDS[g.kind].emoji,
      title: g.name,
      text: `${g.team_days} de ${plural(g.team_goal, 'treino')} na semana`,
    })),
    ...(activeChallenge
      ? [
          {
            href: '/aluno/desafios',
            icon: (myRank && medal(myRank.position)) || '🏆',
            title: activeChallenge.name,
            text: myRank ? `Você está em ${myRank.position}º, com ${plural(myRank.score, 'treino')}` : 'Desafio em andamento',
          },
        ]
      : []),
    ...(extras.length
      ? [
          {
            href: '/aluno/treinos',
            icon: <Dumbbell className="h-6 w-6" />,
            title: extras.length === 1 ? extras[0].name : `${extras.length} treinos extras`,
            text: 'Para fazer quando quiser',
          },
        ]
      : []),
    ...(isSolo && workout
      ? [{ href: '/aluno/rotina', icon: <Repeat className="h-6 w-6" />, title: 'Trocar ou editar treino', text: workout.name }]
      : []),
    {
      href: '/aluno/evolucao',
      icon: <Award className="h-6 w-6" />,
      title: 'Minha evolução',
      text: upNext ? `Próxima medalha: ${upNext.label}` : 'Sua sequência e suas medalhas',
    },
  ];

  return (
    <div className="space-y-4">
      {goalMet && <CelebrateOnce id={`goal-${week.days[0].date}`} />}

      <header className="flex items-start justify-between gap-3 pb-1">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-bold">Olá, {profile?.full_name?.split(' ')[0] ?? 'aluno'}</h1>
          <p className="text-muted-foreground">
            {trainedToday
              ? 'Treino de hoje feito. Mandou bem!'
              : streak.lastChance
                ? 'Treine hoje para não perder a sequência.'
                : streak.shouldRest
                  ? 'Hoje pode ser dia de descanso.'
                  : 'Bora treinar hoje?'}
          </p>
        </div>
        {streak.current > 0 && (
          <Link
            href="/aluno/evolucao"
            className="tp-tap flex h-11 shrink-0 items-center gap-1.5 rounded-full border bg-card pl-3 pr-4 font-display text-lg font-extrabold"
            aria-label={`Sequência de ${plural(streak.current, 'dia')}. Ver minha evolução`}
          >
            <Flame className="tp-flame h-5 w-5 fill-accent text-accent" /> {streak.current}
          </Link>
        )}
      </header>

      {firstNotice}
      {!!otherNotices.length && (
        <details className="group !mt-1">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-center gap-1 text-sm font-bold text-muted-foreground [&::-webkit-details-marker]:hidden">
            {otherNotices.length === 1 ? 'Mais 1 aviso' : `Mais ${otherNotices.length} avisos`}
            <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" aria-hidden />
          </summary>
          <div className="space-y-3 pt-1">{otherNotices}</div>
        </details>
      )}

      <ProfileNotice show={!!rankMe && joinedBeforeProfile(rankMe.consent_at)} />

      {rankFirst && rankCard}

      {workout && nextDay ? (
        <WorkoutHero
          eyebrow={trainedToday ? 'Próximo treino' : 'Treino de hoje'}
          dayKey={nextDay.key}
          title={nextDay.label}
          detail={plural((nextDay.exercises ?? []).length, 'exercício')}
        >
          <Button className={heroButton} asChild>
            <Link href={`/aluno/treinos/${workout.id}?day=${encodeURIComponent(nextDay.key)}`}>
              <StartWorkoutLabel studentId={student!.id} workoutId={workout.id} dayKey={nextDay.key}>
                {trainedToday ? 'Ver próximo treino' : 'Ver treino de hoje'}
              </StartWorkoutLabel>{' '}
              <ArrowRight className="h-5 w-5" />
            </Link>
          </Button>
        </WorkoutHero>
      ) : rankFirst ? (
        <LinkCard
          href="/aluno/rotina"
          icon={<Dumbbell className="h-5 w-5" />}
          title="Escolha um treino"
          text="Já vem pronto, para casa ou academia."
        />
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

      <WeekStrip week={week} target={weeklyTarget} streak={streak} activeDays={activeDays} />

      {!rankFirst && rankCard}

      <LinkList label="Atalhos" items={shortcuts} />

      <EnableNotifications />
    </div>
  );
}
