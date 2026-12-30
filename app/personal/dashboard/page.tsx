import Link from 'next/link';
import { ArrowRight, CalendarDays, ChevronRight, ClipboardList, Crown, Medal } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { InviteStudentDialog } from '@/components/personal/invite-student-dialog';
import { OverviewPerformanceChart } from '@/components/personal/overview-performance-chart';
import { FirstStepsCard } from '@/components/personal/first-steps-card';
import { EnableNotifications } from '@/components/aluno/enable-notifications';
import { LinkNoticeCard } from '@/components/link-notice-card';
import { LinkCard } from '@/components/link-card';
import { LinkList } from '@/components/link-list';
import { cn, dayInBrasilia, initials, plural } from '@/lib/utils';
import { addDays, dayStart, lessonsSummary, timeInBrasilia } from '@/lib/lessons';
import { weeklyStats } from '@/lib/weekly-stats';
import { getPlanTier } from '@/lib/plans';
import { paidPlansOpen } from '@/lib/plan-offer';

const DAY = 86_400_000;

/** "hoje", "ontem", "há 5 dias", contando dias do calendário de Brasília. */
function lastWorkoutStatus(last: string | null) {
  if (!last) return { text: 'Ainda não treinou', days: Infinity };
  const days = Math.round((Date.parse(dayInBrasilia(new Date())) - Date.parse(dayInBrasilia(last))) / DAY);
  return { text: days <= 0 ? 'Treinou hoje' : days === 1 ? 'Treinou ontem' : `Treinou há ${days} dias`, days };
}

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
    { data: workoutRows },
    { count: totalLogs },
    { count: pendingAnamneses },
    { data: recentLogs },
    { data: linkNotices },
    { data: todayLessons },
    { count: lessonRequests },
  ] = await Promise.all([
    supabase.from('profiles').select('full_name, plan').eq('id', user!.id).single(),
    supabase
      .from('students')
      .select('id, created_at, profile:profiles!students_profile_id_fkey(full_name, avatar_url)')
      .eq('personal_id', user!.id)
      .order('created_at', { ascending: false }),
    supabase.from('workouts').select('student_id, is_active').eq('personal_id', user!.id),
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
    supabase
      .from('lessons')
      .select('starts_at')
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
  ]);

  const tier = getPlanTier(profile?.plan ?? 'free');
  const logs = (recentLogs ?? []) as unknown as { student_id: string; completed_at: string; pse: number | null }[];
  const weeks = weeklyStats(logs);
  const [lastWeek, thisWeek] = weeks.slice(-2);

  const withWorkout = new Set((workoutRows ?? []).filter((w) => w.is_active).map((w) => w.student_id));
  const students = ((studentRows ?? []) as any[]).map((s) => {
    const status = lastWorkoutStatus(logs.find((l) => l.student_id === s.id)?.completed_at ?? null);
    // Quem acabou de entrar e ainda não treinou não conta como parado.
    const quiet = status.days >= 7 && Date.now() - Date.parse(s.created_at) >= 7 * DAY;
    return { id: s.id as string, name: (s.profile?.full_name ?? 'Aluno') as string, avatar: s.profile?.avatar_url as string | null, quiet, noWorkout: !withWorkout.has(s.id), ...status };
  });
  const hasStudents = students.length > 0;
  const nextLesson = (todayLessons ?? []).find((l) => Date.parse(l.starts_at) > Date.now());
  const waiting = students.filter((s) => s.noWorkout).length;
  const quiet = students.filter((s) => s.quiet).length;
  // Primeiro quem está sem treino montado, depois quem está parado há mais tempo.
  const shown = [...students].sort((a, b) => Number(b.noWorkout) - Number(a.noWorkout) || (a.days === b.days ? 0 : b.days - a.days)).slice(0, 5);
  const newestStudentHref = hasStudents ? `/personal/alunos/${students[0].id}` : '/personal/alunos';

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-4 pb-1">
        <div>
          <h1 className="font-display text-2xl font-bold">Olá, {profile?.full_name?.split(' ')[0] ?? 'personal'}</h1>
          <p className="text-muted-foreground">
            {hasStudents ? 'Veja como estão seus alunos.' : 'Vamos colocar seu primeiro aluno para treinar?'}
          </p>
        </div>
        <InviteStudentDialog currentPlan={profile?.plan} paidOpen={paidPlansOpen()} />
      </header>

      <LinkNoticeCard notices={linkNotices ?? []} to="personal" />

      <FirstStepsCard
        steps={[
          {
            title: 'Convide seu primeiro aluno',
            text: 'Toque em "Convidar aluno" aqui em cima e mande o link pelo WhatsApp. O mesmo link serve para todos. Enquanto espera, deixe um treino modelo pronto.',
            done: hasStudents,
            href: '/personal/templates/novo',
            action: 'Montar um modelo',
          },
          {
            title: 'Monte o treino dele',
            text: 'Comece de um treino pronto ou monte do zero. O treino aparece na hora no celular do aluno.',
            done: !!workoutRows?.length,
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

      {hasStudents && (
        <>
          {!!lessonRequests && (
            <LinkCard
              href="/personal/agenda"
              icon={<CalendarDays className="h-5 w-5" />}
              title={plural(lessonRequests, 'pedido para remarcar', 'pedidos para remarcar')}
              text="Toque para aceitar ou escolher outro horário."
            />
          )}

          <section className="rounded-3xl border bg-card p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-lg font-bold">Seus alunos</h2>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/personal/alunos">
                  Ver todos <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>
            {waiting > 0 && (
              <p className="text-sm font-bold">
                {waiting === 1 ? '1 aluno espera' : `${waiting} alunos esperam`} você montar o treino.
              </p>
            )}
            {quiet > 0 && (
              <p className="text-sm text-muted-foreground">
                {quiet === 1 ? '1 aluno está' : `${quiet} alunos estão`} sem treinar há uma semana ou mais. Que tal mandar um oi?
              </p>
            )}
            <ul className="mt-2 divide-y">
              {shown.map((s) => (
                <li key={s.id}>
                  <Link href={`/personal/alunos/${s.id}${s.noWorkout ? '/treino/novo' : ''}`} className="flex items-center gap-3 py-3">
                    <Avatar className="h-11 w-11">
                      <AvatarImage src={s.avatar ?? undefined} alt="" />
                      <AvatarFallback>{initials(s.name)}</AvatarFallback>
                    </Avatar>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-display font-bold">{s.name}</span>
                      <span className={cn('block text-sm', s.noWorkout ? 'font-bold text-accent' : s.days <= 1 ? 'text-success' : 'text-muted-foreground')}>
                        {s.noWorkout ? 'Falta montar o treino' : s.text}
                      </span>
                    </span>
                    <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-3xl border bg-card p-5">
            <div className="flex items-center gap-4">
              <p className="shrink-0 font-display text-5xl font-black leading-none tracking-tight text-accent tabular-nums">
                {thisWeek.trainings}
              </p>
              <div className="min-w-0">
                <h2 className="font-display text-lg font-bold leading-tight">
                  {thisWeek.trainings === 1 ? 'Treino feito esta semana' : 'Treinos feitos esta semana'}
                </h2>
                <p className="text-sm text-muted-foreground">
                  {lastWeek.trainings > 0 ? `Na semana passada foram ${lastWeek.trainings}.` : `De ${plural(students.length, 'aluno')}.`}
                  {thisWeek.avgPse !== null && ` Esforço médio: ${thisWeek.avgPse.toLocaleString('pt-BR')} de 10.`}
                </p>
              </div>
            </div>
            <OverviewPerformanceChart data={weeks} />
          </section>

          <LinkList
            label="Atalhos"
            items={[
              {
                href: '/personal/agenda',
                icon: <CalendarDays className="h-6 w-6" />,
                title: 'Agenda de hoje',
                text: `${lessonsSummary(todayLessons?.length ?? 0)}${nextLesson ? `. A próxima é às ${timeInBrasilia(nextLesson.starts_at)}` : ''}`,
              },
              ...(pendingAnamneses
                ? [
                    {
                      href: '/personal/anamneses',
                      icon: <ClipboardList className="h-6 w-6" />,
                      title: 'Anamneses sem resposta',
                      text: plural(pendingAnamneses, 'aluno ainda não respondeu', 'alunos ainda não responderam'),
                    },
                  ]
                : []),
              {
                href: '/personal/rank',
                icon: <Medal className="h-6 w-6" />,
                title: 'Rank dos personais',
                text: 'Veja como está a sua turma',
              },
              ...(tier.studentLimit !== null
                ? [
                    {
                      href: '/personal/configuracoes/plano',
                      icon: <Crown className="h-6 w-6" />,
                      title: `Plano ${tier.name}`,
                      text: `${students.length} de ${plural(tier.studentLimit, 'aluno')}`,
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
