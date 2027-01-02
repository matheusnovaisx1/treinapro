import type { Metadata } from 'next';
import Link from 'next/link';
import { WorkoutHistoryList, type WorkoutHistoryEntry } from '@/components/aluno/workout-history-list';
import { AreaTabs } from '@/components/nav/area-tabs';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { DumbbellMascot } from '@/components/ui/mascot';
import { createClient } from '@/lib/supabase/server';
import { dayInBrasilia, plural } from '@/lib/utils';
import { computeStreak, trainedDays } from '@/lib/streak';
import { dayLabels } from '@/lib/workout-history';

export const metadata: Metadata = { title: 'Histórico | TreinaPro' };

type WorkoutExercise = {
  exercise_id?: string;
  name?: string;
  sets?: number;
  reps?: string;
  rest_seconds?: number;
};

type WorkoutDay = { key: string; label: string; exercises?: WorkoutExercise[] };

export default async function HistoricoPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: student } = await supabase.from('students').select('id').eq('profile_id', user!.id).maybeSingle();
  const [{ data: logs }, { data: workouts }] = student
    ? await Promise.all([
        supabase
          .from('workout_logs')
          .select('id, workout_id, day_key, completed_at, pse, comment, duration_seconds, loads')
          .eq('student_id', student.id)
          .order('completed_at', { ascending: false }),
        supabase.from('workouts').select('id, name, days').eq('student_id', student.id),
      ])
    : [{ data: null }, { data: null }];

  const workoutRows = workouts ?? [];
  const labels = dayLabels(workoutRows);
  const workoutsById = new Map(workoutRows.map((workout) => [workout.id, workout]));
  const activeDays = trainedDays(logs);
  const entries: WorkoutHistoryEntry[] = (logs ?? []).map((log) => {
    const workout = workoutsById.get(log.workout_id);
    const day = ((workout?.days as WorkoutDay[] | null) ?? []).find((item) => item.key === log.day_key);
    const loads = (log.loads as Record<string, { weight?: string; reps?: string }> | null) ?? {};
    const exercises = (day?.exercises ?? []).map((exercise) => ({
      name: exercise.name ?? 'Exercício',
      sets: Number(exercise.sets) || null,
      reps: exercise.reps ?? null,
      restSeconds: Number(exercise.rest_seconds) || null,
      load: exercise.exercise_id ? loads[exercise.exercise_id] ?? null : null,
    }));

    return {
      id: log.id,
      workoutName: workout?.name ?? 'Treino',
      dayLabel: labels.get(`${log.workout_id}:${log.day_key}`) ?? 'Treino',
      completedAt: log.completed_at,
      durationSeconds: log.duration_seconds,
      pse: log.pse,
      comment: log.comment,
      exercises,
      streak: computeStreak(activeDays, dayInBrasilia(new Date(log.completed_at))).current,
    };
  });

  return (
    <div className="space-y-5">
      <AreaTabs text={entries.length ? `${plural(entries.length, 'treino feito', 'treinos feitos')} até aqui.` : undefined} />
      {entries.length ? (
        <WorkoutHistoryList entries={entries} />
      ) : (
        <EmptyState illustration={<DumbbellMascot />} title="Seu primeiro treino aparece aqui" description="Conclua um treino e ele fica guardado com a data, o tempo e o esforço.">
          <Button variant="accent" asChild>
            <Link href="/aluno/treinos">Ver meus treinos</Link>
          </Button>
        </EmptyState>
      )}
    </div>
  );
}
