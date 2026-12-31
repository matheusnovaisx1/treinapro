'use client';

import Link from 'next/link';
import { EndLinkCard } from '@/components/end-link-card';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { FileUp, Plus, Copy, Pencil, Crown } from 'lucide-react';
import { StudentNotes } from '@/components/personal/student-notes';
import { EvolutionChart, type EvolutionPoint } from '@/components/personal/evolution-chart';
import { LoadProgressChart } from '@/components/load-progress-chart';
import { EmptyState } from '@/components/ui/empty-state';
import { SendAnamneseDialog } from '@/components/personal/send-anamnese-dialog';
import { RequestAssessmentDialog } from '@/components/personal/request-assessment-dialog';
import { AssessmentImages } from '@/components/personal/assessment-images';
import { AssessmentComparisonCard } from '@/components/personal/assessment-comparison-card';
import { ExportReportButton } from '@/components/personal/export-report-button';
import { WorkoutActiveButton } from '@/components/personal/workout-active-button';
import { assessmentLabel, isPendingAssessment } from '@/lib/assessments';
import { formatDate, cn, plural } from '@/lib/utils';
import { exerciseNames, loadRecords } from '@/lib/workout-history';
import { RecordList } from '@/components/record-list';
import { formatDurationLabel } from '@/lib/workout-format';

export function StudentTabs({
  studentId,
  studentName,
  studentEmail,
  notes,
  anamneses,
  assessments,
  workouts,
  workoutLogs,
  templates,
  evolutionData,
  canExportReport,
}: {
  studentId: string;
  studentName: string;
  studentEmail: string;
  notes: string | null;
  anamneses: any[];
  assessments: any[];
  workouts: any[];
  workoutLogs: any[];
  templates: any[];
  evolutionData: EvolutionPoint[];
  canExportReport: boolean;
}) {
  const exerciseNameById = exerciseNames(workouts);

  // Resumo de acompanhamento (frequência e esforço médio).
  const now = Date.now();
  const last30 = workoutLogs.filter(
    (l) => now - new Date(l.completed_at).getTime() <= 30 * 24 * 60 * 60 * 1000
  ).length;
  const pseValues = workoutLogs.map((l) => l.pse).filter((v): v is number => typeof v === 'number');
  const avgPse = pseValues.length ? Math.round((pseValues.reduce((a, b) => a + b, 0) / pseValues.length) * 10) / 10 : null;

  const records = loadRecords(workoutLogs, exerciseNameById);

  return (
    <Tabs defaultValue="treinos">
      <TabsList>
        <TabsTrigger value="treinos">Treinos</TabsTrigger>
        <TabsTrigger value="feedbacks">Feedbacks</TabsTrigger>
        <TabsTrigger value="dados">Dados</TabsTrigger>
        <TabsTrigger value="anamnese">Anamnese</TabsTrigger>
        <TabsTrigger value="avaliacoes">Avaliações</TabsTrigger>
      </TabsList>

      {/* DADOS */}
      <TabsContent value="dados" className="space-y-6">
        <EvolutionChart data={evolutionData} />
        <LoadProgressChart logs={workoutLogs} exerciseNameById={exerciseNameById} />
        <RecordList title="Recordes de carga" records={records} />
        <StudentNotes studentId={studentId} initialNotes={notes} />
        <EndLinkCard studentId={studentId} otherName={studentName} as="personal" />
      </TabsContent>

      {/* ANAMNESE */}
      <TabsContent value="anamnese" className="space-y-4">
        <div className="flex justify-end">
          <SendAnamneseDialog studentId={studentId} templates={templates} />
        </div>
        {!anamneses.length && <EmptyState emoji="📋" title="Nenhuma anamnese ainda" description="Envie uma anamnese para conhecer melhor o aluno." />}
        {anamneses.map((a) => (
          <Card key={a.id}>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <CardTitle className="text-base">Enviada em {formatDate(a.sent_at)}</CardTitle>
              <Badge variant={a.status === 'completed' ? 'success' : 'secondary'}>
                {a.status === 'completed' ? 'Respondida' : 'Pendente'}
              </Badge>
            </CardHeader>
            {a.status === 'completed' && (
              <CardContent className="space-y-3">
                {(a.questions ?? []).map((q: any) => (
                  <div key={q.id} className="border-b pb-2 text-sm last:border-0">
                    <p className="font-medium">{q.text}</p>
                    <p className="text-muted-foreground">{a.answers?.[q.id] ?? '—'}</p>
                  </div>
                ))}
              </CardContent>
            )}
          </Card>
        ))}
      </TabsContent>

      {/* AVALIAÇÕES */}
      <TabsContent value="avaliacoes" className="space-y-4">
        <div className="flex justify-end">
          <RequestAssessmentDialog studentId={studentId} />
        </div>
        <AssessmentComparisonCard assessments={assessments} />
        {!assessments.length && <EmptyState emoji="📸" title="Nenhuma avaliação ainda" description="Peça fotos e medidas para acompanhar a evolução física." />}
        {assessments.map((a) => (
          <Card key={a.id}>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <CardTitle className="text-base">{assessmentLabel(a.type)}</CardTitle>
              <span className="text-xs text-muted-foreground">{formatDate(a.created_at)}</span>
            </CardHeader>
            <CardContent className="space-y-4">
              {!!Object.keys(a.data ?? {}).length && (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {Object.entries(a.data).map(([key, value]) => (
                    <div key={key} className="rounded-2xl bg-muted p-3">
                      <p className="text-xs capitalize text-muted-foreground">{key}</p>
                      <p className="font-semibold">{String(value)}</p>
                    </div>
                  ))}
                </div>
              )}
              {isPendingAssessment(a) ? (
                <p className="text-sm text-muted-foreground">Pedido enviado. Esperando o aluno responder.</p>
              ) : (
                <AssessmentImages paths={a.images ?? []} />
              )}
            </CardContent>
          </Card>
        ))}
      </TabsContent>

      {/* TREINOS */}
      <TabsContent value="treinos" className="space-y-4">
        <div className="flex gap-2 [&>*]:flex-1 sm:[&>*]:flex-none">
          <Button variant="outline" asChild>
            <Link href={`/personal/alunos/${studentId}/treino/importar`}>
              <FileUp className="h-4 w-4" /> Importar
            </Link>
          </Button>
          <Button variant="accent" asChild>
            <Link href={`/personal/alunos/${studentId}/treino/novo`}>
              <Plus className="h-4 w-4" /> Novo treino
            </Link>
          </Button>
        </div>
        {!workouts.length && <EmptyState emoji="🏋️" title="Nenhum treino ainda" description="Monte a primeira rotina de treino para este aluno." />}
        {workouts.map((w) => (
          <Card key={w.id}>
            <CardContent className="space-y-4 p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="font-display font-bold leading-tight">{w.name}</h3>
                  <p className="text-sm text-muted-foreground">
                    {w.is_extra && 'Extra, '}
                    {plural((w.days ?? []).length, 'dia')}
                    {w.end_date && `, até ${formatDate(w.end_date)}`}
                  </p>
                </div>
                <Badge variant={w.is_active ? 'success' : 'secondary'}>{w.is_active ? 'Ativo' : 'Encerrado'}</Badge>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" variant="outline" asChild>
                  <Link href={`/personal/alunos/${studentId}/treino/${w.id}/editar`}>
                    <Pencil /> Editar
                  </Link>
                </Button>
                <Button size="sm" variant="outline" asChild>
                  <Link href={`/personal/alunos/${studentId}/treino/novo?clone=${w.id}`}>
                    <Copy /> Clonar
                  </Link>
                </Button>
                <WorkoutActiveButton workout={w} studentId={studentId} />
              </div>
            </CardContent>
          </Card>
        ))}
      </TabsContent>

      {/* FEEDBACKS */}
      <TabsContent value="feedbacks" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2 text-sm">
            <span className="rounded-2xl bg-muted px-2.5 py-1">
              <strong>{workoutLogs.length}</strong> treino{workoutLogs.length === 1 ? '' : 's'}
            </span>
            <span className="rounded-2xl bg-muted px-2.5 py-1">
              <strong>{last30}</strong> nos últimos 30 dias
            </span>
            {avgPse !== null && (
              <span className="rounded-2xl bg-muted px-2.5 py-1">
                Esforço médio <strong>{avgPse}</strong>
              </span>
            )}
          </div>
          {canExportReport ? (
            <ExportReportButton studentName={studentName} workoutLogs={workoutLogs} anamneses={anamneses} records={records} />
          ) : (
            <Button variant="outline" size="sm" asChild>
              <Link href="/personal/configuracoes/plano">
                <Crown className="h-4 w-4 text-accent" /> Relatório PDF no Premium
              </Link>
            </Button>
          )}
        </div>
        {!workoutLogs.length && <EmptyState emoji="💬" title="Nenhum feedback ainda" description="Quando o aluno concluir treinos, os feedbacks aparecem aqui." />}
        {workoutLogs.map((log) => {
          const loadEntries = Object.entries((log.loads as Record<string, { weight?: string; reps?: string }>) ?? {}).filter(
            ([, v]) => v && (v.weight || v.reps)
          );
          return (
            <Card key={log.id}>
              <CardContent className="space-y-2 p-5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-medium">{formatDate(log.completed_at)}</p>
                    {log.day_key && <Badge variant="secondary">Treino {log.day_key}</Badge>}
                    {log.duration_seconds > 0 && (
                      <span className="text-xs text-muted-foreground">⏱ {formatDurationLabel(log.duration_seconds)}</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">Esforço</span>
                    <Badge variant={log.pse >= 8 ? 'destructive' : log.pse >= 5 ? 'accent' : 'success'}>{log.pse}/10</Badge>
                  </div>
                </div>
                <Progress value={(log.pse ?? 0) * 10} className={cn(log.pse >= 8 && '[&>div]:bg-destructive')} />
                {log.comment && <p className="text-sm text-muted-foreground">"{log.comment}"</p>}
                {loadEntries.length > 0 && (
                  <div className="mt-1 space-y-0.5 border-t pt-2">
                    <p className="text-xs font-medium text-muted-foreground">Cargas registradas</p>
                    <ul className="grid gap-x-4 gap-y-0.5 text-sm sm:grid-cols-2">
                      {loadEntries.map(([exId, v]) => (
                        <li key={exId} className="flex justify-between gap-2">
                          <span className="truncate text-muted-foreground">{exerciseNameById.get(exId) ?? 'Exercício'}</span>
                          <span className="shrink-0 font-medium">
                            {v.weight ? `${v.weight}kg` : ''}
                            {v.weight && v.reps ? ' × ' : ''}
                            {v.reps ? `${v.reps}` : ''}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </TabsContent>
    </Tabs>
  );
}
