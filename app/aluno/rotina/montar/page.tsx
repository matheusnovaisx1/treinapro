import { PageHeader } from '@/components/nav/page-header';
import { notFound, redirect } from 'next/navigation';
import { nanoid } from 'nanoid';
import { createClient } from '@/lib/supabase/server';
import { WorkoutBuilder } from '@/components/personal/workout-builder';
import { EnsureSoloAccount } from '@/components/aluno/ensure-solo-account';

// Montador de treino de quem não tem personal (novo ou edição do atual).
export default async function MontarRotinaPage(props: { searchParams: Promise<{ editar?: string }> }) {
  const searchParams = await props.searchParams;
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

  let initialWorkout;
  if (searchParams.editar) {
    const { data: workout } = await supabase
      .from('workouts')
      .select('*')
      .eq('id', searchParams.editar)
      .eq('personal_id', user!.id)
      .maybeSingle();
    if (!workout) notFound();
    initialWorkout = {
      name: workout.name,
      start_date: workout.start_date,
      end_date: workout.end_date,
      is_extra: workout.is_extra,
      days: ((workout.days as any[]) ?? []).map((d) => ({
        ...d,
        exercises: ((d.exercises as any[]) ?? []).map((e) => ({ ...e, uid: e.uid ?? nanoid(8) })),
      })),
    };
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={initialWorkout ? 'Editar treino' : 'Montar meu treino'}
        back={{ href: '/aluno/rotina', label: 'a escolha de treino' }}
        text="Escolha os exercícios e ajuste séries, repetições e pausa."
      />
      <WorkoutBuilder
        solo
        studentId={student.id}
        personalId={user!.id}
        exercisesLibrary={(exercises as any) ?? []}
        initialWorkout={initialWorkout}
        workoutId={initialWorkout ? searchParams.editar : undefined}
      />
    </div>
  );
}
