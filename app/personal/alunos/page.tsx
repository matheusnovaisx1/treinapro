import { AreaTabs } from '@/components/nav/area-tabs';
import { createClient } from '@/lib/supabase/server';
import { paidPlansOpen } from '@/lib/plan-offer';
import { InviteStudentDialog } from '@/components/personal/invite-student-dialog';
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

  return (
    <div className="space-y-6">
      <AreaTabs>
        <InviteStudentDialog currentPlan={profile?.plan} paidOpen={paidPlansOpen()} />
      </AreaTabs>

      <StudentsList students={studentsWithActivity as any} />
    </div>
  );
}
