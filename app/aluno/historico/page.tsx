import type { Metadata } from 'next';
import Link from 'next/link';
import { AreaTabs } from '@/components/nav/area-tabs';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { DumbbellMascot } from '@/components/ui/mascot';
import { createClient } from '@/lib/supabase/server';
import { formatDate, plural } from '@/lib/utils';
import { dayLabels } from '@/lib/workout-history';

export const metadata: Metadata = { title: 'Histórico | TreinaPro' };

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
          .select('id, workout_id, day_key, completed_at, pse, comment, duration_seconds')
          .eq('student_id', student.id)
          .order('completed_at', { ascending: false }),
        supabase.from('workouts').select('id, days').eq('student_id', student.id),
      ])
    : [{ data: null }, { data: null }];
  const labels = dayLabels(workouts ?? []);

  return (
    <div className="space-y-5">
      <AreaTabs text={logs?.length ? `${plural(logs.length, 'treino feito', 'treinos feitos')} até aqui.` : undefined} />
      {logs?.length ? (
        <ul className="rounded-3xl bg-card px-5">
          {logs.map((log) => (
            <li key={log.id} className="flex items-center justify-between gap-3 border-b py-3.5 last:border-0">
              <div className="min-w-0">
                <p className="truncate font-bold">{labels.get(`${log.workout_id}:${log.day_key}`) ?? 'Treino'}</p>
                <p className="text-sm text-muted-foreground">
                  {formatDate(log.completed_at)}
                  {!!log.duration_seconds && `, ${Math.max(1, Math.round(log.duration_seconds / 60))} min`}
                </p>
                {log.comment && <p className="text-sm text-muted-foreground">“{log.comment}”</p>}
              </div>
              {log.pse !== null && <Badge variant={log.pse >= 8 ? 'destructive' : 'secondary'}>Esforço {log.pse}</Badge>}
            </li>
          ))}
        </ul>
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
