import { PageHeader } from '@/components/nav/page-header';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { EnsureSoloAccount } from '@/components/aluno/ensure-solo-account';
import { ImportWorkout } from '@/components/import-workout';

// Importar o treino de outro app, para quem não tem personal.
export default async function ImportarRotinaPage({ searchParams }: { searchParams: Promise<{ origem?: string }> }) {
  const fromWorkouts = (await searchParams).origem === 'treinos';
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [{ data: profile }, { data: student }, { data: exercises }] = await Promise.all([
    supabase.from('profiles').select('personal_id').eq('id', user!.id).single(),
    supabase.from('students').select('id').eq('profile_id', user!.id).eq('personal_id', user!.id).maybeSingle(),
    supabase
      .from('exercises')
      .select('id, name, category, muscle_group, equipment, video_url, is_public, created_by')
      .order('name'),
  ]);
  if (profile?.personal_id) redirect('/aluno/dashboard');
  if (!student) return <EnsureSoloAccount />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Importar treino"
        back={fromWorkouts
          ? { href: '/aluno/treinos', label: 'Treinos' }
          : { href: '/aluno/rotina', label: 'a escolha de treino' }}
        text="Traga o treino que você já faz em outro app."
      />
      <ImportWorkout solo studentId={student.id} personalId={user!.id} exercisesLibrary={(exercises as any) ?? []} />
    </div>
  );
}
