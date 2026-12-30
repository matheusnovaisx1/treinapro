import { PageHeader } from '@/components/nav/page-header';
import { CalendarDays } from 'lucide-react';
import { PersonalAgenda } from '@/components/lessons/personal-agenda';
import { InviteStudentDialog } from '@/components/personal/invite-student-dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { addDays, dayStart, isDay, mondayOf, type LessonWithStudent } from '@/lib/lessons';
import { paidPlansOpen } from '@/lib/plan-offer';
import { createClient } from '@/lib/supabase/server';
import { dayInBrasilia } from '@/lib/utils';

const WITH_STUDENT = '*, student:students!inner(profile:profiles!students_profile_id_fkey(full_name, avatar_url))';

function withStudent(rows: unknown): LessonWithStudent[] {
  return ((rows ?? []) as any[]).map((r) => ({
    ...r,
    student: { name: r.student?.profile?.full_name ?? 'Aluno', avatar: r.student?.profile?.avatar_url ?? null },
  }));
}

export default async function PersonalAgendaPage(props: { searchParams: Promise<{ dia?: string | string[]; aluno?: string | string[] }> }) {
  const { dia, aluno } = await props.searchParams;
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const today = dayInBrasilia(new Date());
  const day = isDay(dia) ? dia : today;
  const week = mondayOf(day);

  const [{ data: studentRows }, { data: lessons }, { data: requests }, { data: profile }] = await Promise.all([
    supabase
      .from('students')
      .select('id, profile:profiles!students_profile_id_fkey(full_name)')
      .eq('personal_id', user!.id)
      .neq('profile_id', user!.id),
    supabase
      .from('lessons')
      .select(WITH_STUDENT)
      .eq('personal_id', user!.id)
      .neq('status', 'cancelada')
      .gte('starts_at', dayStart(week))
      .lt('starts_at', dayStart(addDays(week, 7)))
      .order('starts_at'),
    supabase
      .from('lessons')
      .select(WITH_STUDENT)
      .eq('personal_id', user!.id)
      .eq('status', 'remarcar')
      .gt('starts_at', new Date().toISOString())
      .order('starts_at'),
    supabase.from('profiles').select('plan').eq('id', user!.id).single(),
  ]);

  const students = ((studentRows ?? []) as any[])
    .map((s) => ({ id: s.id as string, name: (s.profile?.full_name ?? 'Aluno') as string }))
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));

  if (!students.length) {
    return (
      <div className="space-y-4">
        <PageHeader title="Agenda" />
        <EmptyState
          illustration={<CalendarDays className="h-12 w-12 text-accent" />}
          title="Sua agenda começa com um aluno"
          description="Convide o primeiro. Depois você marca as aulas aqui e ele confirma pelo app."
        >
          <InviteStudentDialog currentPlan={profile?.plan} paidOpen={paidPlansOpen()} />
        </EmptyState>
      </div>
    );
  }

  const openFor = students.find((s) => s.id === aluno)?.id;
  return (
    <PersonalAgenda
      key={openFor}
      students={students}
      lessons={withStudent(lessons)}
      requests={withStudent(requests)}
      week={week}
      day={day}
      today={today}
      openFor={openFor}
    />
  );
}
