import { Dumbbell } from 'lucide-react';
import { AchievementShelf } from '@/components/aluno/achievement-shelf';
import { WeekStrip } from '@/components/aluno/week-strip';
import { LinkCard } from '@/components/link-card';
import { PhaseProgress } from '@/components/periodization/phase-progress';
import { computeProgress, type MesocycleRow } from '@/lib/periodization';
import { loadProgress } from '@/lib/student-progress';
import { createClient } from '@/lib/supabase/server';
import { splitWorkouts } from '@/lib/workouts';

export default async function EvolucaoPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: student } = await supabase.from('students').select('id').eq('profile_id', user!.id).maybeSingle();
  const [{ streak, activeDays, week, achievements, upNext }, { data: workouts }, { data: plan }] = await Promise.all([
    loadProgress(supabase, user!.id, student?.id),
    student
      ? supabase.from('workouts').select('*').eq('student_id', student.id).eq('is_active', true).order('created_at', { ascending: false })
      : { data: null },
    student
      ? supabase
          .from('training_plans')
          .select('id, mesocycles(ord, focus, planned_weeks, start_date, end_date)')
          .eq('student_id', student.id)
          .eq('status', 'active')
          .maybeSingle()
      : { data: null },
  ]);

  const { routine } = splitWorkouts(workouts ?? []);
  const mesocycles: MesocycleRow[] = (((plan as any)?.mesocycles as any[]) ?? []).sort((a, b) => a.ord - b.ord);
  const phase = computeProgress(mesocycles);

  return (
    <div className="space-y-4">
      <header className="pb-1">
        <h1 className="font-display text-2xl font-bold">Minha evolução</h1>
        <p className="text-muted-foreground">Sua sequência, sua semana e suas medalhas.</p>
      </header>

      <WeekStrip week={week} target={((routine?.days as any[]) ?? []).length} streak={streak} activeDays={activeDays} showStreak />
      <AchievementShelf achievements={achievements} next={upNext} />
      {phase && <PhaseProgress progress={phase} className="rounded-3xl p-5" />}
      <LinkCard
        href="/aluno/treinos"
        icon={<Dumbbell className="h-5 w-5" />}
        title="Cargas e histórico"
        text="Seus recordes e tudo o que você já treinou."
      />
    </div>
  );
}
