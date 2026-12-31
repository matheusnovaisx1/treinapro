'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import {
  addDays,
  DURATIONS,
  lessonError,
  lessonWhen,
  overlapping,
  REPEAT_WEEKS,
  repeatDays,
  timeInBrasilia,
  WEEKDAY_SHORT,
  weekdayList,
  weekdayOf,
  type LessonWithStudent,
} from '@/lib/lessons';
import { notifyServer } from '@/lib/notify-client';
import { createClient } from '@/lib/supabase/client';
import { cn, dayInBrasilia, plural } from '@/lib/utils';

export type AgendaStudent = { id: string; name: string };

type Busy = { id: string; starts_at: string; minutes: number; student_id: string };

/** Marca aulas novas ou, com `lesson`, muda o horário de uma que já existe. */
export function LessonFormDialog({
  open,
  onOpenChange,
  students,
  day: firstDay,
  studentId,
  lesson,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  students: AgendaStudent[];
  day: string;
  studentId?: string;
  lesson?: LessonWithStudent;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        {/* Montado a cada abertura: os campos sempre começam do estado atual. */}
        <LessonForm students={students} firstDay={firstDay} studentId={studentId} lesson={lesson} close={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

function LessonForm({
  students,
  firstDay,
  studentId,
  lesson,
  close,
}: {
  students: AgendaStudent[];
  firstDay: string;
  studentId?: string;
  lesson?: LessonWithStudent;
  close: () => void;
}) {
  const router = useRouter();
  const today = dayInBrasilia(new Date());
  // Ao responder um pedido, o formulário já abre no horário que o aluno sugeriu.
  const start = lesson?.proposed_at ?? lesson?.starts_at;
  const [student, setStudent] = useState(studentId ?? (students.length === 1 ? students[0].id : ''));
  const [day, setDay] = useState(start ? dayInBrasilia(start) : firstDay);
  const [time, setTime] = useState(start ? timeInBrasilia(start) : '07:00');
  const [minutes, setMinutes] = useState(lesson?.minutes ?? 60);
  const [place, setPlace] = useState(lesson?.place ?? '');
  const [repeat, setRepeat] = useState(false);
  const [extraDays, setExtraDays] = useState<number[]>([]);
  const [weeks, setWeeks] = useState(12);
  const [following, setFollowing] = useState(false);
  const [busy, setBusy] = useState<Busy[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let alive = true;
    void createClient()
      .from('lessons')
      .select('id, starts_at, minutes, student_id')
      .neq('status', 'cancelada')
      .gte('starts_at', new Date().toISOString())
      .order('starts_at')
      .limit(1000)
      .then(({ data }) => alive && setBusy(data ?? []));
    return () => {
      alive = false;
    };
  }, []);

  const weekday = day ? weekdayOf(day) : null;
  const days = useMemo(() => {
    if (!day || weekday === null) return [];
    return !lesson && repeat ? repeatDays(day, [weekday, ...extraDays], weeks) : [day];
  }, [day, weekday, lesson, repeat, extraDays, weeks]);
  const clash = time ? overlapping(busy.filter((b) => b.id !== lesson?.id), days, time, minutes)[0] : undefined;
  const clashName = clash && (students.find((s) => s.id === clash.student_id)?.name ?? 'outro aluno');

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!student && !lesson) {
      toast.error('Escolha o aluno');
      return;
    }
    if (Date.parse(`${day}T${time}:00-03:00`) <= Date.now()) {
      toast.error('Escolha um horário que ainda não passou');
      return;
    }
    setSaving(true);
    const supabase = createClient();
    const { data, error } = lesson
      ? await supabase.rpc('lesson_move', { p_id: lesson.id, p_day: day, p_time: time, p_minutes: minutes, p_place: place, p_following: following })
      : await supabase.rpc('lesson_create', { p_student_id: student, p_days: days, p_time: time, p_minutes: minutes, p_place: place });
    setSaving(false);
    if (error) {
      toast.error('Não foi possível salvar', { description: lessonError(error.message) });
      return;
    }
    notifyServer('aula', [lesson?.id ?? (data as string)]);
    toast.success(lesson ? 'Aula atualizada' : days.length > 1 ? `${days.length} aulas marcadas` : 'Aula marcada');
    close();
    router.push(`/personal/agenda?dia=${day}`);
    router.refresh();
  }

  const oldWeekday = lesson && weekdayOf(dayInBrasilia(lesson.starts_at));

  return (
    <form onSubmit={save} className="space-y-4">
      <DialogHeader>
        <DialogTitle>{lesson ? `Mudar aula de ${lesson.student.name.split(' ')[0]}` : 'Marcar aula'}</DialogTitle>
        <DialogDescription>
          {lesson ? `Marcada para ${lessonWhen(lesson.starts_at)}. Se o horário mudar, o aluno confirma de novo.` : 'O aluno recebe um aviso e confirma pelo app.'}
        </DialogDescription>
      </DialogHeader>

      {!lesson && (
        <div className="space-y-1.5">
          <Label htmlFor="aula-aluno">Aluno</Label>
          <Select value={student} onValueChange={setStudent}>
            <SelectTrigger id="aula-aluno">
              <SelectValue placeholder="Escolha o aluno" />
            </SelectTrigger>
            <SelectContent>
              {students.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="aula-dia">Dia</Label>
          <Input id="aula-dia" type="date" required min={today} max={addDays(today, 365)} value={day} onChange={(e) => setDay(e.target.value)} className="appearance-none px-3" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="aula-hora">Hora</Label>
          <Input id="aula-hora" type="time" required value={time} onChange={(e) => setTime(e.target.value)} className="appearance-none px-3" />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="aula-duracao">Duração</Label>
          <Select value={String(minutes)} onValueChange={(v) => setMinutes(Number(v))}>
            <SelectTrigger id="aula-duracao">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {DURATIONS.map((d) => (
                <SelectItem key={d} value={String(d)}>
                  {d} min
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="aula-local">Local (opcional)</Label>
          <Input id="aula-local" maxLength={80} placeholder="Academia, parque" value={place} onChange={(e) => setPlace(e.target.value)} className="px-3" />
        </div>
      </div>

      {!lesson && weekday !== null && (
        <div className="space-y-3 rounded-2xl border p-4">
          <label className="flex items-center justify-between gap-3">
            <span className="font-medium">Repetir toda semana</span>
            <Switch checked={repeat} onCheckedChange={setRepeat} />
          </label>
          {repeat && (
            <>
              <div className="grid grid-cols-7 gap-1.5" role="group" aria-label="Dias da semana">
                {[1, 2, 3, 4, 5, 6, 0].map((d) => {
                  const fixed = d === weekday;
                  const on = fixed || extraDays.includes(d);
                  return (
                    <button
                      key={d}
                      type="button"
                      aria-pressed={on}
                      disabled={fixed}
                      onClick={() => setExtraDays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]))}
                      className={cn('h-11 rounded-xl border border-transparent bg-foreground/[0.07] text-sm font-bold', on ? 'border-accent bg-accent text-accent-foreground' : 'text-muted-foreground')}
                    >
                      {WEEKDAY_SHORT[d]}
                    </button>
                  );
                })}
              </div>
              <Select value={String(weeks)} onValueChange={(v) => setWeeks(Number(v))}>
                <SelectTrigger aria-label="Por quanto tempo">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {REPEAT_WEEKS.map((r) => (
                    <SelectItem key={r.weeks} value={String(r.weeks)}>
                      {r.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-sm text-muted-foreground">{plural(days.length, 'aula')}. O aluno confirma todas de uma vez.</p>
            </>
          )}
        </div>
      )}

      {lesson?.series_id && oldWeekday !== undefined && (
        <label className="flex items-center justify-between gap-3 rounded-2xl border p-4">
          <span className="text-sm font-medium">
            Mudar também as próximas aulas de {weekdayList([oldWeekday])} às {timeInBrasilia(lesson.starts_at)}
          </span>
          <Switch checked={following} onCheckedChange={setFollowing} />
        </label>
      )}

      {clash && (
        <p role="status" className="rounded-2xl bg-gold/15 p-3 text-sm">
          Neste horário você já tem aula com {clashName} ({lessonWhen(clash.starts_at)}). Dá para marcar mesmo assim, se for uma aula em dupla.
        </p>
      )}

      <DialogFooter className="gap-2">
        <Button type="button" variant="ghost" onClick={close} disabled={saving}>
          Voltar
        </Button>
        <Button type="submit" variant="accent" disabled={saving}>
          {saving && <Loader2 className="h-4 w-4 animate-spin" />} {lesson ? 'Salvar' : days.length > 1 ? `Marcar ${days.length} aulas` : 'Marcar aula'}
        </Button>
      </DialogFooter>
    </form>
  );
}
