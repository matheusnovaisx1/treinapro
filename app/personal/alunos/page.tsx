import { AreaTabs } from '@/components/nav/area-tabs';
import { createClient } from '@/lib/supabase/server';
import { paidPlansOpen } from '@/lib/plan-offer';
import { InviteStudentDialog } from '@/components/personal/invite-student-dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { DumbbellMascot } from '@/components/ui/mascot';
import { StudentsList } from '@/components/personal/students-list';

export default async function AlunosPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profile } = await supabase.from('profiles').select('plan').eq('id', user!.id).single();

  const { data: students } = await supabase
    .from('students')
    .select('id, status, created_at, profile:profiles!students_profile_id_fkey(full_name, email, avatar_url)')
    .eq('personal_id', user!.id)
    .order('created_at', { ascending: false });

  const studentIds = (students ?? []).map((s) => s.id);
  const { data: logs } = studentIds.length
    ? await supabase.from('workout_logs').select('student_id, completed_at').in('student_id', studentIds).order('completed_at', { ascending: false })
    : { data: [] as any[] };

  const lastWorkoutByStudent = new Map<string, string>();
  (logs ?? []).forEach((log: any) => {
    if (!lastWorkoutByStudent.has(log.student_id)) lastWorkoutByStudent.set(log.student_id, log.completed_at);
  });

  const studentsWithActivity = (students ?? []).map((s) => ({ ...s, lastWorkoutAt: lastWorkoutByStudent.get(s.id) ?? null }));

  const invite = <InviteStudentDialog currentPlan={profile?.plan} paidOpen={paidPlansOpen()} />;

  if (!students?.length) {
    return (
      <div className="space-y-6">
        <AreaTabs />
        <EmptyState
          illustration={<DumbbellMascot />}
          title="Nenhum aluno por enquanto"
          description="Mande seu link pelo WhatsApp. Quem criar a conta aparece aqui."
        >
          {invite}
        </EmptyState>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <AreaTabs>{invite}</AreaTabs>

      <StudentsList students={studentsWithActivity as any} />
    </div>
  );
}
