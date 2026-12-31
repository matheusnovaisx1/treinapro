import { Share2 } from 'lucide-react';
import { AchievementShelf } from '@/components/aluno/achievement-shelf';
import { PseHistoryChart } from '@/components/aluno/pse-history-chart';
import { WeekStrip } from '@/components/aluno/week-strip';
import { LinkCard } from '@/components/link-card';
import { LoadProgressChart } from '@/components/load-progress-chart';
import { AreaTabs } from '@/components/nav/area-tabs';
import { PhaseProgress } from '@/components/periodization/phase-progress';
import { RecordList } from '@/components/record-list';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { monthName, recapHref, recapToShow } from '@/lib/month-recap';
import { computeProgress, type MesocycleRow } from '@/lib/periodization';
import { season } from '@/lib/rank';
import { loadProgress } from '@/lib/student-progress';
import { createClient } from '@/lib/supabase/server';
import { formatDate } from '@/lib/utils';
import { exerciseNames, loadRecords } from '@/lib/workout-history';
import { splitWorkouts } from '@/lib/workouts';

export default async function EvolucaoPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: student } = await supabase.from('students').select('id').eq('profile_id', user!.id).maybeSingle();
  const [{ streak, activeDays, week, achievements, upNext }, { data: workouts }, { data: plan }, { data: logs }] = await Promise.all([
    loadProgress(supabase, user!.id, student?.id),
    student ? supabase.from('workouts').select('*').eq('student_id', student.id).order('created_at', { ascending: false }) : { data: null },
    student
      ? supabase
          .from('training_plans')
          .select('id, mesocycles(ord, focus, planned_weeks, start_date, end_date)')
          .eq('student_id', student.id)
          .eq('status', 'active')
          .maybeSingle()
      : { data: null },
    student
      ? supabase.from('workout_logs').select('completed_at, pse, loads').eq('student_id', student.id).order('completed_at', { ascending: false })
      : { data: null },
  ]);

  const { routine } = splitWorkouts(workouts ?? []);
  const mesocycles: MesocycleRow[] = (((plan as any)?.mesocycles as any[]) ?? []).sort((a, b) => a.ord - b.ord);
  const phase = computeProgress(mesocycles);
  const names = exerciseNames(workouts ?? []);
  const effort = (logs ?? [])
    .slice(0, 15)
    .reverse()
    .map((l) => ({ date: formatDate(l.completed_at).slice(0, 5), pse: l.pse ?? 0 }));

  // Na virada, quem procura o resumo quer o do mês que acabou.
  const recap = recapToShow() ?? { season: season(), isPast: false };

  return (
    <div className="space-y-4">
      <AreaTabs />
      <WeekStrip week={week} target={((routine?.days as any[]) ?? []).length} streak={streak} activeDays={activeDays} showStreak />
      <LinkCard
        href={recapHref(recap.isPast)}
        tone="gold"
        icon={<Share2 />}
        title={`Seu resumo de ${monthName(recap.season)}`}
        text="Treinos, cargas e medalhas em um card para postar."
      />
      <AchievementShelf achievements={achievements} next={upNext} />
      {phase && <PhaseProgress progress={phase} className="p-5" />}
      <RecordList title="Seus recordes" records={loadRecords(logs ?? [], names)} />
      {!!logs?.length && (
        <>
          <LoadProgressChart logs={logs as any} exerciseNameById={names} />
          <Card>
            <CardHeader>
              <CardTitle>Esforço de cada treino</CardTitle>
              <p className="text-sm text-muted-foreground">De 0, bem leve, a 10, no limite.</p>
            </CardHeader>
            <CardContent>
              <PseHistoryChart data={effort} />
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
