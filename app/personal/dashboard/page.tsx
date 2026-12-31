import { Suspense } from 'react';
import Link from 'next/link';
import { ArrowRight, CalendarClock, ClipboardList, Crown, Medal, UserSearch, Wallet } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { InviteStudentDialog } from '@/components/personal/invite-student-dialog';
import { OverviewPerformanceChart } from '@/components/personal/overview-performance-chart';
import { FailedRenewalNotice } from '@/components/personal/failed-renewal-notice';
import { FirstStepsCard } from '@/components/personal/first-steps-card';
import { TodayList } from '@/components/personal/today-list';
import { EnableNotifications } from '@/components/aluno/enable-notifications';
import { feesToSolve } from '@/components/fee-home-card';
import { LinkNoticeCard } from '@/components/link-notice-card';
import { LinkCard } from '@/components/link-card';
import { LinkList } from '@/components/link-list';
import { addDays, dayStart, lessonsSummary, timeInBrasilia } from '@/lib/lessons';
import { dayInBrasilia, plural } from '@/lib/utils';
import { todayItems, trainedLately, type TodayStudent } from '@/lib/today';
import { weeklyStats } from '@/lib/weekly-stats';
import { getPlanTier } from '@/lib/plans';
import { paidPlansOpen } from '@/lib/plan-offer';

const DAY = 86_400_000;

export default async function PersonalDashboardPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const day = dayInBrasilia(new Date());
  const eightWeeksAgo = new Date(Date.now() - 8 * 7 * DAY);
  const [
    { data: profile },
    { data: studentRows },
    { count: totalWorkouts },
    { count: totalLogs },
    { count: pendingAnamneses },
    { data: recentLogs },
    { data: linkNotices },
    { data: contacts },
    { data: listing },
    { data: sentMessages },
    { data: todayLessons },
    { count: lessonRequests },
    { data: feeRows },
  ] = await Promise.all([
    supabase.from('profiles').select('full_name, plan, stripe_customer_id').eq('id', user!.id).single(),
    supabase
      .from('students')
      .select(
        'id, profile_id, created_at, profile:profiles!students_profile_id_fkey(full_name, avatar_url), workouts(id, name, is_extra, start_date, end_date, created_at), workout_logs(completed_at)'
      )
      .eq('personal_id', user!.id)
      .eq('workouts.is_active', true)
      .order('created_at', { ascending: false })
      // Só o último treino de cada aluno.
      .order('completed_at', { ascending: false, referencedTable: 'workout_logs' })
      .limit(1, { referencedTable: 'workout_logs' }),
    supabase.from('workouts').select('id', { count: 'exact', head: true }).eq('personal_id', user!.id),
    supabase
      .from('workout_logs')
      .select('id, students!inner(personal_id)', { count: 'exact', head: true })
      .eq('students.personal_id', user!.id),
    supabase.from('anamneses').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
    supabase
      .from('workout_logs')
      .select('student_id, completed_at, pse, students!inner(personal_id)')
      .eq('students.personal_id', user!.id)
      .gte('completed_at', eightWeeksAgo.toISOString())
      .order('completed_at', { ascending: false }),
    supabase.rpc('link_notices_mine'),
    supabase.rpc('contact_requests_inbox'),
    supabase.from('personal_listings').select('profile_id').eq('profile_id', user!.id).maybeSingle(),
    supabase
      .from('messages')
      .select('receiver_id, created_at')
      .eq('sender_id', user!.id)
      .gte('created_at', new Date(Date.now() - 8 * DAY).toISOString())
      .order('created_at', { ascending: false }),
    supabase
      .from('lessons')
      .select('starts_at, student_id')
      .eq('personal_id', user!.id)
      .neq('status', 'cancelada')
      .gte('starts_at', dayStart(day))
      .lt('starts_at', dayStart(addDays(day, 1)))
      .order('starts_at'),
    supabase
      .from('lessons')
      .select('id', { count: 'exact', head: true })
      .eq('personal_id', user!.id)
      .eq('status', 'remarcar')
      .gt('starts_at', new Date().toISOString()),
    supabase.rpc('fee_overview'),
  ]);

  const newContacts = (contacts ?? []).filter((c) => c.status === 'novo').length;
  const tier = getPlanTier(profile?.plan ?? 'free');
  const logs = (recentLogs ?? []) as unknown as { student_id: string; completed_at: string; pse: number | null }[];
  const weeks = weeklyStats(logs);
  const [lastWeek, thisWeek] = weeks.slice(-2);

  const base = ((studentRows ?? []) as any[]).map((s) => ({
    id: s.id as string,
    profileId: s.profile_id as string,
    name: (s.profile?.full_name ?? 'Aluno') as string,
    avatar: (s.profile?.avatar_url ?? null) as string | null,
    since: s.created_at as string,
    workouts: s.workouts as TodayStudent['workouts'],
    lastWorkoutAt: (s.workout_logs[0]?.completed_at ?? null) as string | null,
    lastMessageAt: sentMessages?.find((m) => m.receiver_id === s.profile_id)?.created_at ?? null,
  }));
  const hasStudents = base.length > 0;

  // As cargas só interessam para quem treinou hoje ou ontem: é daí que sai o recorde.
  const trainedIds = base.filter((s) => trainedLately(s.lastWorkoutAt)).map((s) => s.id);
  const { data: history } = trainedIds.length
    ? await supabase
        .from('students')
        .select('id, workouts(days), workout_logs(completed_at, loads)')
        .in('id', trainedIds)
        .order('completed_at', { ascending: false, referencedTable: 'workout_logs' })
        .limit(200, { referencedTable: 'workout_logs' })
    : { data: [] };
  const historyById = new Map(((history ?? []) as any[]).map((h) => [h.id as string, h]));
  const today = todayItems(
    base.map((s) => {
      const h = historyById.get(s.id);
      return { ...s, logs: h?.workout_logs ?? [], days: (h?.workouts ?? []).flatMap((w: any) => w.days ?? []) };
    })
  );

  const newestStudentHref = hasStudents ? `/personal/alunos/${base[0].id}` : '/personal/alunos';
  const nextLesson = (todayLessons ?? []).find((l) => Date.parse(l.starts_at) > Date.now());

  const invite = <InviteStudentDialog currentPlan={profile?.plan} paidOpen={paidPlansOpen()} />;
  // O passo "Monte o treino dele" já pede o mesmo que a lista pediria.
  const stepCoversToday = base.length === 1 && !totalWorkouts;

  const fees = feesToSolve(feeRows?.[0]);
  const toSolve = (
    <LinkList
      title="Para resolver"
      items={[
        ...(newContacts > 0
          ? [{ href: '/personal/novos-alunos', icon: <UserSearch />, title: plural(newContacts, 'novo pedido', 'novos pedidos'), text: 'Alguém quer treinar com você' }]
          : []),
        ...(lessonRequests
          ? [{ href: '/personal/agenda', icon: <CalendarClock />, title: plural(lessonRequests, 'pedido para remarcar', 'pedidos para remarcar'), text: 'Aceite ou escolha outro horário' }]
          : []),
        ...(fees ? [{ href: '/personal/mensalidades', icon: <Wallet />, title: 'Mensalidades', text: fees }] : []),
      ]}
    />
  );

  return (
    <div className="space-y-5">
      <header className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-bold">Olá, {profile?.full_name?.split(' ')[0] ?? 'personal'}</h1>
          <p className="text-muted-foreground">
            {hasStudents ? 'Veja como estão seus alunos.' : 'Vamos colocar seu primeiro aluno para treinar?'}
          </p>
        </div>
        {/* Sem aluno, o convite é o primeiro passo logo abaixo. */}
        {hasStudents && invite}
      </header>

      {paidPlansOpen() && profile?.plan !== 'free' && (
        <Suspense fallback={null}>
          <FailedRenewalNotice customerId={profile?.stripe_customer_id} />
        </Suspense>
      )}

      <LinkNoticeCard notices={linkNotices ?? []} to="personal" />

      {!hasStudents && toSolve}

      <FirstStepsCard
        steps={[
          {
            title: 'Convide seu primeiro aluno',
            text: 'Mande o link pelo WhatsApp. O mesmo link serve para todos. Enquanto espera, deixe um modelo de treino pronto.',
            done: hasStudents,
            button: invite,
            href: '/personal/templates/novo',
            action: 'Montar um modelo',
          },
          {
            title: 'Monte o treino dele',
            text: 'Comece de um treino pronto ou monte do zero. O treino aparece na hora no celular do aluno.',
            done: !!totalWorkouts,
            href: `${newestStudentHref}/treino/novo`,
            action: 'Montar treino',
          },
          {
            title: 'Acompanhe o primeiro treino',
            text: 'Quando o aluno concluir, você vê aqui a carga, o tempo e quanto foi puxado.',
            done: !!totalLogs,
            href: newestStudentHref,
            action: 'Ver aluno',
          },
        ]}
      />

      {!hasStudents && !listing && (
        <LinkCard
          href="/personal/novos-alunos"
          icon={<UserSearch className="h-5 w-5" />}
          title="Receba novos alunos"
          text="Apareça para quem procura personal na sua região."
        />
      )}

      {hasStudents && (
        <>
          {nextLesson && (
            <Link href="/personal/agenda" className="tp-tap block rounded-3xl bg-accent p-5 text-accent-foreground">
              <span className="flex items-center justify-between gap-3 text-sm font-bold">
                Próxima aula hoje <ArrowRight className="h-5 w-5" aria-hidden />
              </span>
              <span className="mt-2 flex items-end justify-between gap-4">
                <span className="font-display text-5xl font-black leading-none tracking-tight tabular-nums">{timeInBrasilia(nextLesson.starts_at)}</span>
                <span className="min-w-0 text-right">
                  <span className="block truncate font-display text-lg font-extrabold leading-tight">
                    {base.find((s) => s.id === nextLesson.student_id)?.name ?? 'Aluno'}
                  </span>
                  <span className="block text-sm font-semibold">{lessonsSummary(todayLessons?.length ?? 0)} no dia</span>
                </span>
              </span>
            </Link>
          )}

          {toSolve}

          {!stepCoversToday && <TodayList items={today} userId={user!.id} />}

          <section className="rounded-3xl bg-card p-5">
            <div className="flex items-center gap-4">
              <p className="shrink-0 font-display text-5xl font-black leading-none tracking-tight text-accent tabular-nums">
                {thisWeek.trainings}
              </p>
              <div className="min-w-0">
                <h2 className="font-display text-lg font-bold leading-tight">
                  {thisWeek.trainings === 1 ? 'Treino feito esta semana' : 'Treinos feitos esta semana'}
                </h2>
                <p className="text-sm text-muted-foreground">
                  {lastWeek.trainings > 0 ? `Na semana passada foram ${lastWeek.trainings}.` : `De ${plural(base.length, 'aluno')}.`}
                  {thisWeek.avgPse !== null && ` Esforço médio: ${thisWeek.avgPse.toLocaleString('pt-BR')} de 10.`}
                </p>
              </div>
            </div>
            <OverviewPerformanceChart data={weeks} />
          </section>

          <LinkList
            title="Sua turma"
            items={[
              // Com aula pela frente, a agenda já está no bloco laranja.
              ...(!nextLesson
                ? [
                    {
                      href: '/personal/agenda',
                      icon: <CalendarClock />,
                      title: 'Agenda',
                      text: todayLessons?.length ? 'As aulas de hoje já foram' : 'Nenhuma aula hoje',
                    },
                  ]
                : []),
              ...(pendingAnamneses
                ? [
                    {
                      href: '/personal/alunos',
                      icon: <ClipboardList />,
                      title: 'Anamneses sem resposta',
                      text: plural(pendingAnamneses, 'aluno ainda não respondeu', 'alunos ainda não responderam'),
                    },
                  ]
                : []),
              ...(!listing
                ? [
                    {
                      href: '/personal/novos-alunos',
                      icon: <UserSearch />,
                      title: 'Receba novos alunos',
                      text: 'Apareça para quem procura personal',
                    },
                  ]
                : []),
              {
                href: '/personal/rank',
                icon: <Medal />,
                title: 'Rank dos personais',
                text: 'Veja como está a sua turma',
              },
              ...(tier.studentLimit !== null
                ? [
                    {
                      href: '/personal/configuracoes/plano',
                      icon: <Crown />,
                      title: `Plano ${tier.name}`,
                      text: `${base.length} de ${plural(tier.studentLimit, 'aluno')}`,
                    },
                  ]
                : []),
            ]}
          />

          <EnableNotifications audience="personal" />
        </>
      )}
    </div>
  );
}
