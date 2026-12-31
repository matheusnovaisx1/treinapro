import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { WorkoutRunner } from '@/components/aluno/workout-runner';
import { trainedDays } from '@/lib/streak';

export default async function TreinoExecucaoPage(props: {
  params: Promise<{ workoutId: string }>;
  searchParams: Promise<{ day?: string }>;
}) {
  const params = await props.params;
  const searchParams = await props.searchParams;
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: student } = await supabase.from('students').select('id').eq('profile_id', user!.id).single();
  if (!student) notFound();

  const { data: workout } = await supabase.from('workouts').select('*').eq('id', params.workoutId).eq('student_id', student.id).single();
  if (!workout) notFound();

  const days = (workout.days as any[]) ?? [];
  const day = days.find((d) => d.key === searchParams.day) ?? days[0];
  if (!day) notFound();

  const exerciseIds = (day.exercises ?? []).map((e: any) => e.exercise_id);
  const { data: exerciseDetails } = exerciseIds.length
    ? await supabase.from('exercises').select('id, video_url, category').in('id', exerciseIds)
    : { data: [] as any[] };

  const detailsById = new Map((exerciseDetails ?? []).map((e) => [e.id, e]));
  const exercises = (day.exercises ?? []).map((e: any) => ({
    ...e,
    video_url: detailsById.get(e.exercise_id)?.video_url ?? null,
    category: detailsById.get(e.exercise_id)?.category ?? e.category ?? null,
  }));

  // Cargas do aluno: última (referência no input) e recorde (maior peso já feito).
  const { data: recentLogs } = await supabase
    .from('workout_logs')
    .select('loads, completed_at')
    .eq('student_id', student.id)
    .order('completed_at', { ascending: false });

  const lastLoads: Record<string, { weight?: string; reps?: string }> = {};
  const bestLoads: Record<string, number> = {};
  for (const log of recentLogs ?? []) {
    const loads = (log.loads as Record<string, { weight?: string; reps?: string }>) ?? {};
    for (const [exId, val] of Object.entries(loads)) {
      if (!lastLoads[exId] && val && (val.weight || val.reps)) lastLoads[exId] = val; // mais recente vence
      const w = parseFloat(String(val?.weight ?? '').replace(',', '.'));
      if (!isNaN(w) && w > 0) bestLoads[exId] = Math.max(bestLoads[exId] ?? 0, w);
    }
  }

  // Para mostrar a sequência atualizada quando o treino terminar.
  const [{ data: measured }, { data: manual }, { data: rankMe }, { data: manualOpen }] = await Promise.all([
    supabase.from('rank_activities').select('started_at, ended_at').eq('profile_id', user!.id).order('started_at', { ascending: false }).limit(1000),
    supabase.from('rank_manual_activities').select('day, minutes').eq('profile_id', user!.id).order('day', { ascending: false }).limit(1000),
    supabase.from('rank_participants').select('profile_id, health_consent_at').eq('profile_id', user!.id).maybeSingle(),
    supabase.rpc('rank_manual_open'),
  ]);

  return (
    <WorkoutRunner
      workoutId={workout.id}
      studentId={student.id}
      userId={user!.id}
      healthConsented={!!rankMe?.health_consent_at}
      dayKey={day.key}
      dayLabel={day.label}
      exercises={exercises}
      lastLoads={lastLoads}
      bestLoads={bestLoads}
      activeDays={trainedDays(recentLogs, measured, manual)}
      canLogInRank={!!rankMe && !!manualOpen}
    />
  );
}
