'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CalendarPlus, Check, ChevronLeft, ChevronRight, Loader2, MapPin, Pencil, X } from 'lucide-react';
import { toast } from 'sonner';
import { LessonFormDialog, type AgendaStudent } from '@/components/lessons/lesson-form-dialog';
import { LessonStatusBadge } from '@/components/lessons/lesson-status';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { addDays, capitalize, dayLabel, lessonError, lessonsSummary, lessonWhen, timeInBrasilia, WEEKDAY_SHORT, weekdayOf, type LessonWithStudent } from '@/lib/lessons';
import { notifyServer } from '@/lib/notify-client';
import { createClient } from '@/lib/supabase/client';
import { cn, dayInBrasilia, initials } from '@/lib/utils';

type Form = { studentId?: string; lesson?: LessonWithStudent };

export function PersonalAgenda({
  students,
  lessons,
  requests,
  week,
  day,
  today,
  openFor,
}: {
  students: AgendaStudent[];
  lessons: LessonWithStudent[];
  requests: LessonWithStudent[];
  week: string; // segunda-feira
  day: string;
  today: string;
  openFor?: string;
}) {
  const router = useRouter();
  const [form, setForm] = useState<Form | null>(openFor ? { studentId: openFor } : null);
  const [cancelling, setCancelling] = useState<LessonWithStudent | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  // Só libera os botões com a tela atualizada: antes disso a aula ainda é a versão antiga.
  const [refreshing, startRefresh] = useTransition();
  const busy = saving ?? (refreshing ? 'tela' : null);

  const days = Array.from({ length: 7 }, (_, i) => addDays(week, i));
  const byDay = (d: string) => lessons.filter((l) => dayInBrasilia(l.starts_at) === d);
  const shown = byDay(day);

  async function run(id: string, action: () => PromiseLike<{ error: { message: string } | null }>, done: string) {
    setSaving(id);
    const { error } = await action();
    setSaving(null);
    if (error) toast.error('Não deu certo', { description: lessonError(error.message) });
    else {
      notifyServer('aula', [id]);
      toast.success(done);
      setCancelling(null);
    }
    startRefresh(() => router.refresh());
  }

  const accept = (l: LessonWithStudent) =>
    run(l.id, () => createClient().rpc('lesson_accept', { p_id: l.id, p_proposed: l.proposed_at! }), 'Aula remarcada');
  const cancel = (l: LessonWithStudent, following: boolean) =>
    run(l.id, () => createClient().rpc('lesson_cancel', { p_id: l.id, p_following: following }), following ? 'Aulas canceladas' : 'Aula cancelada');

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-4 pb-1">
        <div>
          <h1 className="font-display text-2xl font-bold">Agenda</h1>
          <p className="text-muted-foreground">{lessonsSummary(lessons.length)} nesta semana</p>
        </div>
        <Button variant="accent" onClick={() => setForm({})}>
          <CalendarPlus /> Marcar aula
        </Button>
      </header>

      {requests.length > 0 && (
        <section aria-label="Pedidos para remarcar" className="space-y-3 rounded-3xl border border-gold/50 bg-card p-5">
          <h2 className="font-display text-lg font-bold">Pedidos para remarcar</h2>
          <ul className="divide-y">
            {requests.map((l) => {
              const possible = l.proposed_at && Date.parse(l.proposed_at) > Date.now();
              return (
                <li key={l.id} className="space-y-3 py-3 first:pt-0 last:pb-0">
                  <div>
                    <p className="font-display font-bold">{l.student.name}</p>
                    <p className="text-sm text-muted-foreground">Aula {lessonWhen(l.starts_at)}</p>
                    <p className="text-sm">
                      {l.proposed_at ? (
                        <>
                          Prefere <strong>{lessonWhen(l.proposed_at)}</strong>
                        </>
                      ) : (
                        'Não pode neste horário e deixou você escolher outro'
                      )}
                    </p>
                    {l.note && <p className="mt-1 break-words text-sm text-muted-foreground">“{l.note}”</p>}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {possible && (
                      <Button variant="success" onClick={() => accept(l)} disabled={!!busy}>
                        {busy === l.id ? <Loader2 className="animate-spin" /> : <Check />} Aceitar
                      </Button>
                    )}
                    <Button variant="outline" onClick={() => setForm({ lesson: l })} disabled={!!busy}>
                      Escolher horário
                    </Button>
                    <Button variant="ghost" onClick={() => setCancelling(l)} disabled={!!busy}>
                      Cancelar aula
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="rounded-3xl border bg-card p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <Button size="icon" variant="ghost" className="h-11 w-11" asChild>
            <Link href={`/personal/agenda?dia=${addDays(week, -7)}`} aria-label="Semana anterior">
              <ChevronLeft />
            </Link>
          </Button>
          <p className="font-display font-bold">
            {`${week.slice(8)}/${week.slice(5, 7)} a ${days[6].slice(8)}/${days[6].slice(5, 7)}`}
          </p>
          <Button size="icon" variant="ghost" className="h-11 w-11" asChild>
            <Link href={`/personal/agenda?dia=${addDays(week, 7)}`} aria-label="Próxima semana">
              <ChevronRight />
            </Link>
          </Button>
        </div>
        <nav aria-label="Dias da semana" className="mt-2 grid grid-cols-7 gap-1.5">
          {days.map((d) => {
            const count = byDay(d).length;
            return (
              <Link
                key={d}
                href={`/personal/agenda?dia=${d}`}
                scroll={false}
                aria-current={d === day ? 'date' : undefined}
                aria-label={`${dayLabel(d, today)}, ${lessonsSummary(count)}`}
                className={cn(
                  'flex flex-col items-center rounded-2xl border py-2',
                  d === day ? 'border-accent bg-accent text-accent-foreground' : d === today ? 'border-accent' : 'border-transparent bg-muted'
                )}
              >
                <span className="text-xs">{WEEKDAY_SHORT[weekdayOf(d)]}</span>
                <span className="font-display text-lg font-extrabold leading-tight">{Number(d.slice(8))}</span>
                <span className="text-xs font-bold">{count || '·'}</span>
              </Link>
            );
          })}
        </nav>

        <h2 className="mt-5 font-display text-lg font-bold">{capitalize(dayLabel(day, today))}</h2>
        {shown.length ? (
          <ul className="divide-y">
            {shown.map((l) => {
              const past = Date.parse(l.starts_at) <= Date.now();
              return (
                <li key={l.id} className={cn('flex items-center gap-3 py-3', past && 'opacity-60')}>
                  <div className="w-14 shrink-0">
                    <p className="font-display text-lg font-extrabold tabular-nums leading-tight">{timeInBrasilia(l.starts_at)}</p>
                    <p className="text-xs text-muted-foreground">{l.minutes} min</p>
                  </div>
                  <Avatar className="hidden h-11 w-11 sm:block">
                    <AvatarImage src={l.student.avatar ?? undefined} alt="" />
                    <AvatarFallback>{initials(l.student.name)}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1 space-y-1">
                    <Link href={`/personal/alunos/${l.student_id}`} className="block truncate font-display font-bold hover:underline">
                      {l.student.name}
                    </Link>
                    {l.place && (
                      <p className="flex items-center gap-1 truncate text-sm text-muted-foreground">
                        <MapPin className="h-3.5 w-3.5 shrink-0" /> <span className="truncate">{l.place}</span>
                      </p>
                    )}
                    {(!past || l.status === 'confirmada') && <LessonStatusBadge status={l.status} as="personal" />}
                  </div>
                  {!past && (
                    <div className="flex shrink-0">
                      <Button size="icon" variant="ghost" className="h-11 w-11" aria-label={`Mudar aula de ${l.student.name}`} onClick={() => setForm({ lesson: l })}>
                        <Pencil />
                      </Button>
                      <Button size="icon" variant="ghost" className="h-11 w-11" aria-label={`Cancelar aula de ${l.student.name}`} onClick={() => setCancelling(l)}>
                        <X />
                      </Button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="flex flex-col items-start gap-3 py-3">
            <p className="text-sm text-muted-foreground">Nenhuma aula neste dia.</p>
            {day >= today && (
              <Button variant="outline" onClick={() => setForm({})}>
                <CalendarPlus /> Marcar neste dia
              </Button>
            )}
          </div>
        )}
      </section>

      <LessonFormDialog
        open={!!form}
        onOpenChange={(v) => !v && setForm(null)}
        students={students}
        day={day >= today ? day : today}
        studentId={form?.studentId}
        lesson={form?.lesson}
      />

      <Dialog open={!!cancelling} onOpenChange={(v) => !v && !busy && setCancelling(null)}>
        <DialogContent>
          {cancelling && (
            <>
              <DialogHeader>
                <DialogTitle>Cancelar aula de {cancelling.student.name.split(' ')[0]}?</DialogTitle>
                <DialogDescription>{capitalize(lessonWhen(cancelling.starts_at))}. O aluno recebe um aviso.</DialogDescription>
              </DialogHeader>
              <DialogFooter className="gap-2">
                <Button variant="ghost" onClick={() => setCancelling(null)} disabled={!!busy}>
                  Voltar
                </Button>
                {cancelling.series_id && (
                  <Button variant="outline" onClick={() => cancel(cancelling, true)} disabled={!!busy}>
                    Esta e as próximas da repetição
                  </Button>
                )}
                <Button variant="destructive" onClick={() => cancel(cancelling, false)} disabled={!!busy}>
                  {busy && <Loader2 className="animate-spin" />} {cancelling.series_id ? 'Só esta' : 'Cancelar aula'}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
