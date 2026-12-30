import { PageHeader } from '@/components/nav/page-header';
import { notFound } from 'next/navigation';
import { nanoid } from 'nanoid';
import { createClient } from '@/lib/supabase/server';
import { starterOptions, templateOptions } from '@/lib/ready-made';
import { WorkoutBuilder } from '@/components/personal/workout-builder';

export default async function NovoTreinoPage(props: {
  params: Promise<{ studentId: string }>;
  searchParams: Promise<{ clone?: string }>;
}) {
  const params = await props.params;
  const searchParams = await props.searchParams;
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: student } = await supabase
    .from('students')
    .select('id')
    .eq('id', params.studentId)
    .eq('personal_id', user!.id)
    .single();

  if (!student) notFound();

  const { data: exercises } = await supabase
    .from('exercises')
    .select('id, name, category, muscle_group, equipment, video_url, is_public, created_by')
    .order('name');

  const { data: templates } = searchParams.clone
    ? { data: null }
    : await supabase
        .from('workout_templates')
        .select('id, name, days')
        .eq('personal_id', user!.id)
        .order('created_at', { ascending: false });
  const readyMade = searchParams.clone ? [] : [...templateOptions(templates ?? []), ...starterOptions(exercises ?? [])];

  let initialWorkout;
  if (searchParams.clone) {
    const { data: source } = await supabase.from('workouts').select('*').eq('id', searchParams.clone).single();
    if (source) {
      initialWorkout = {
        name: `${source.name} (cópia)`,
        start_date: null,
        end_date: null,
        is_extra: source.is_extra,
        days: (source.days as any[]).map((d) => ({
          key: d.key,
          label: d.label,
          exercises: (d.exercises as any[]).map((e) => ({ ...e, uid: nanoid(8) })),
        })),
      };
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={searchParams.clone ? 'Clonar treino' : 'Novo treino'}
        back={{ href: `/personal/alunos/${params.studentId}`, label: 'o aluno' }}
        text="Comece de um treino pronto ou escolha os exercícios. Arraste para reordenar."
      />
      <WorkoutBuilder studentId={params.studentId} personalId={user!.id} exercisesLibrary={(exercises as any) ?? []} initialWorkout={initialWorkout} readyMade={readyMade} />
    </div>
  );
}
