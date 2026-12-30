import { computeAchievements, nextAchievement } from '@/lib/achievements';
import { computeStreak, trainedDays } from '@/lib/streak';
import type { createClient } from '@/lib/supabase/server';
import { currentWeek } from '@/lib/utils';

/** Sequência, semana e conquistas da pessoa, para o Início e a tela Minha evolução. */
export async function loadProgress(supabase: ReturnType<typeof createClient>, userId: string, studentId: string | undefined) {
  const [{ data: recentLogs }, { count: total }, { data: logDates }, { data: measured }, { data: manual }] = await Promise.all([
    studentId
      ? supabase.from('workout_logs').select('completed_at, loads').eq('student_id', studentId).order('completed_at', { ascending: false }).limit(90)
      : { data: null },
    studentId
      ? supabase.from('workout_logs').select('id', { count: 'exact', head: true }).eq('student_id', studentId)
      : { count: 0 },
    // Sequência: treinos concluídos no app e dias que valeram ponto no rank.
    studentId
      ? supabase.from('workout_logs').select('completed_at').eq('student_id', studentId).order('completed_at', { ascending: false }).limit(1000)
      : { data: null },
    supabase.from('rank_activities').select('started_at, ended_at').eq('profile_id', userId).order('started_at', { ascending: false }).limit(1000),
    supabase.from('rank_manual_activities').select('day, minutes').eq('profile_id', userId).order('day', { ascending: false }).limit(1000),
  ]);

  const activeDays = trainedDays(logDates, measured, manual);
  const streak = computeStreak(activeDays);

  // Nº de exercícios distintos com carga registrada (dimensão de conquistas).
  const withLoad = new Set<string>();
  for (const log of recentLogs ?? []) {
    const loads = (log.loads as Record<string, { weight?: string }> | null) ?? {};
    for (const [exerciseId, v] of Object.entries(loads)) {
      if (parseFloat(String(v?.weight ?? '').replace(',', '.')) > 0) withLoad.add(exerciseId);
    }
  }

  return {
    streak,
    activeDays,
    week: currentWeek((recentLogs ?? []).map((l) => l.completed_at)),
    achievements: computeAchievements(streak.best, total ?? 0, withLoad.size),
    upNext: nextAchievement(streak.best, total ?? 0, withLoad.size, streak.current),
  };
}
