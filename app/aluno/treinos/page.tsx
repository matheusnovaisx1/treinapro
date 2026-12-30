import { createClient } from '@/lib/supabase/server';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { splitWorkouts } from '@/lib/workouts';
import { formatDate, plural } from '@/lib/utils';
import { PseHistoryChart } from '@/components/aluno/pse-history-chart';
import { LoadProgressChart } from '@/components/load-progress-chart';
import { EmptyState } from '@/components/ui/empty-state';
import { DumbbellMascot } from '@/components/ui/mascot';

export default async function TreinosHistoricoPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: student } = await supabase.from('students').select('id, personal_id').eq('profile_id', user!.id).maybeSingle();
  // Sem linha em students, a pessoa acabou de criar a conta sem personal.
  const solo = !student || student.personal_id === user!.id;

  const [{ data: logs }, { data: workouts }] = student
    ? await Promise.all([
        supabase
          .from('workout_logs')
          .select('*')
          .eq('student_id', student.id)
          .order('completed_at', { ascending: false }),
        supabase
          .from('workouts')
          .select('id, name, days, is_active, is_extra, created_at')
          .eq('student_id', student.id)
          .order('created_at', { ascending: false }),
      ])
    : [{ data: [] as any[] }, { data: [] as any[] }];

  const { routine, extras } = splitWorkouts(workouts ?? []);
  const available = [...(routine ? [routine] : []), ...extras].filter((w) => (w.days as any[])?.length);

  // Nome do dia feito, para o histórico não ser só uma lista de datas.
  const dayLabels = new Map((workouts ?? []).flatMap((w) => ((w.days as any[]) ?? []).map((d) => [`${w.id}:${d.key}`, d.label as string])));

  const chartData = (logs ?? [])
    .slice(0, 15)
    .reverse()
    .map((l) => ({ date: formatDate(l.completed_at), pse: l.pse ?? 0 }));

  // Nomes de exercício (dos treinos do aluno) para o gráfico de carga.
  const exerciseNameById = new Map<string, string>();
  for (const w of workouts ?? []) {
    for (const d of (w.days as any[]) ?? []) {
      for (const e of (d.exercises as any[]) ?? []) {
        if (e.exercise_id && e.name) exerciseNameById.set(e.exercise_id, e.name);
      }
    }
  }

  // Recordes pessoais: maior peso já registrado por exercício.
  const bestByExercise = new Map<string, number>();
  for (const log of logs ?? []) {
    const loads = (log.loads as Record<string, { weight?: string }>) ?? {};
    for (const [exId, v] of Object.entries(loads)) {
      const wt = parseFloat(String(v?.weight ?? '').replace(',', '.'));
      if (!isNaN(wt) && wt > 0) bestByExercise.set(exId, Math.max(bestByExercise.get(exId) ?? 0, wt));
    }
  }
  const records = Array.from(bestByExercise.entries())
    .map(([exId, weight]) => ({ name: exerciseNameById.get(exId) ?? 'Exercício', weight }))
    .sort((a, b) => b.weight - a.weight);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">Meus treinos</h1>
        <p className="text-sm text-muted-foreground">Escolha um treino para fazer e veja sua evolução.</p>
      </div>

      {available.map((workout) => (
        <Card key={workout.id}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              {workout.name} {workout !== routine && <Badge variant="secondary">Extra</Badge>}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {(workout.days as any[]).map((d) => (
              <Link
                key={d.key}
                href={`/aluno/treinos/${workout.id}?day=${encodeURIComponent(d.key)}`}
                className="tp-tap flex items-center gap-3 rounded-xl bg-muted p-3"
              >
                <Badge variant="accent">{d.key}</Badge>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{d.label}</span>
                  <span className="block text-xs text-muted-foreground">
                    {plural((d.exercises ?? []).length, 'exercício')}
                  </span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
              </Link>
            ))}
          </CardContent>
        </Card>
      ))}

      {records.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">🏆 Meus recordes</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="grid gap-x-4 gap-y-1.5 sm:grid-cols-2">
              {records.map((r) => (
                <li
                  key={r.name}
                  className="flex items-center justify-between gap-2 rounded-md bg-muted px-3 py-2 text-sm"
                >
                  <span className="truncate">{r.name}</span>
                  <span className="shrink-0 font-bold text-accent">{r.weight}kg</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {!!logs?.length && <LoadProgressChart logs={(logs as any) ?? []} exerciseNameById={exerciseNameById} />}

      {!!logs?.length && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Quanto cada treino foi puxado (0 a 10)</CardTitle>
          </CardHeader>
          <CardContent>
            <PseHistoryChart data={chartData} />
          </CardContent>
        </Card>
      )}

      <div className="space-y-3">
        {!!logs?.length && <h2 className="font-display text-lg font-bold">Histórico</h2>}
        {!logs?.length && (
          <EmptyState
            illustration={<DumbbellMascot />}
            title={available.length ? 'Bora começar!' : solo ? 'Escolha seu primeiro treino' : 'Seu treino está a caminho'}
            description={
              available.length
                ? 'Você ainda não concluiu nenhum treino. Seu primeiro registro aparece aqui.'
                : solo
                  ? 'Comece com um treino pronto ou monte o seu. Depois, seu histórico aparece aqui.'
                  : 'Assim que seu personal montar o treino, ele aparece aqui.'
            }
          >
            {!available.length && (
              <Button variant="accent" size="lg" asChild>
                <Link href={solo ? '/aluno/rotina' : '/aluno/chat'}>{solo ? 'Escolher meu treino' : 'Falar com meu personal'}</Link>
              </Button>
            )}
          </EmptyState>
        )}
        {logs?.map((log) => (
          <Card key={log.id}>
            <CardContent className="flex items-center justify-between gap-3 p-4">
              <div className="min-w-0">
                <p className="text-sm font-medium">{dayLabels.get(`${log.workout_id}:${log.day_key}`) ?? 'Treino'}</p>
                <p className="text-xs text-muted-foreground">{formatDate(log.completed_at)}</p>
                {log.comment && <p className="text-xs text-muted-foreground">"{log.comment}"</p>}
              </div>
              <Badge variant={log.pse >= 8 ? 'destructive' : log.pse >= 5 ? 'accent' : 'success'}>
                Esforço {log.pse}/10
              </Badge>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
