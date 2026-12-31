import { PageHeader } from '@/components/nav/page-header';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { StarterWorkoutPicker } from '@/components/aluno/starter-workout-picker';
import { aiVisible } from '@/lib/ai/config';
import { STARTER_EXERCISE_NAMES } from '@/lib/starter-workouts';

// Escolha de treino de quem não tem personal.
export default async function RotinaPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profile } = await supabase.from('profiles').select('personal_id').eq('id', user!.id).single();
  if (profile?.personal_id) redirect('/aluno/dashboard');

  const [{ data: exercises }, { data: current }] = await Promise.all([
    supabase.from('exercises').select('id, name').eq('is_public', true).in('name', STARTER_EXERCISE_NAMES),
    supabase
      .from('workouts')
      .select('id, name')
      .eq('personal_id', user!.id)
      .eq('is_active', true)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title={current ? 'Trocar de treino' : 'Escolha seu treino'}
        back={{ href: '/aluno/treinos', label: 'Treinos' }}
        text={current ? 'Seu histórico continua salvo quando você troca.' : 'Dá para trocar ou editar quando quiser.'}
      />
      <StarterWorkoutPicker
        userId={user!.id}
        exerciseIdByName={Object.fromEntries((exercises ?? []).map((e) => [e.name, e.id]))}
        currentWorkout={current}
        ai={await aiVisible(supabase, user!.id)}
      />
    </div>
  );
}
