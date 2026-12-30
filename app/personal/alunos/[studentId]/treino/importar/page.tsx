import { PageHeader } from '@/components/nav/page-header';
import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { ImportWorkout } from '@/components/import-workout';

// Importar para um aluno o treino que estava em outro app.
export default async function ImportarTreinoPage(props: { params: Promise<{ studentId: string }> }) {
  const params = await props.params;
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [{ data: student }, { data: exercises }] = await Promise.all([
    supabase.from('students').select('id').eq('id', params.studentId).eq('personal_id', user!.id).single(),
    supabase
      .from('exercises')
      .select('id, name, category, muscle_group, equipment, video_url, is_public, created_by')
      .order('name'),
  ]);
  if (!student) notFound();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Importar treino"
        back={{ href: `/personal/alunos/${student.id}`, label: 'o aluno' }}
        text="Traga para este aluno um treino que está em outro app."
      />
      <ImportWorkout studentId={student.id} personalId={user!.id} exercisesLibrary={(exercises as any) ?? []} />
    </div>
  );
}
