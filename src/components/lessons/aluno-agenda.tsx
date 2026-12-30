'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Loader2, MapPin } from 'lucide-react';
import { toast } from 'sonner';
import { LessonStatusBadge } from '@/components/lessons/lesson-status';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { addDays, capitalize, groupTitle, groupToConfirm, lessonError, lessonWhen, newestSeen, type Lesson } from '@/lib/lessons';
import { notifyServer } from '@/lib/notify-client';
import { createClient } from '@/lib/supabase/client';
import { cn, dayInBrasilia, plural } from '@/lib/utils';

const FIRST = 8;

export function AlunoAgenda({ lessons, personalName }: { lessons: Lesson[]; personalName: string }) {
  const router = useRouter();
  const [saving, setSaving] = useState<string | null>(null);
  // Só libera os botões com a tela atualizada: antes disso a aula ainda é a versão antiga.
  const [refreshing, startRefresh] = useTransition();
  const busy = saving ?? (refreshing ? 'tela' : null);
  const [asking, setAsking] = useState<Lesson | null>(null);
  const [all, setAll] = useState(false);
  const toConfirm = groupToConfirm(lessons);
  const shown = all ? lessons : lessons.slice(0, FIRST);

  async function confirm(group: Lesson[]) {
    setSaving(group[0].id);
    const { error } = await createClient().rpc('lesson_confirm', { p_ids: group.map((l) => l.id), p_seen: newestSeen(group) });
    setSaving(null);
    if (error) toast.error('Não foi possível confirmar', { description: lessonError(error.message) });
    else {
      notifyServer('aula', [group[0].id]);
      toast.success(group.length > 1 ? `${group.length} aulas confirmadas` : 'Aula confirmada');
    }
    startRefresh(() => router.refresh());
  }

  return (
    <>
      {toConfirm.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-lg font-bold">Para confirmar</h2>
          {toConfirm.map((group) => (
            <div key={group[0].id} className="space-y-3 rounded-3xl border border-accent bg-card p-5">
              <div>
                <p className="font-display text-lg font-bold">{groupTitle(group)}</p>
                <p className="text-sm text-muted-foreground">
                  {group.length > 1 ? `${plural(group.length, 'aula')} de ` : ''}
                  {group[0].minutes} minutos{group[0].place ? `, ${group[0].place}` : ''}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="accent" onClick={() => confirm(group)} disabled={!!busy}>
                  {busy === group[0].id ? <Loader2 className="animate-spin" /> : <Check />}
                  {group.length > 1 ? 'Confirmar todas' : 'Confirmar'}
                </Button>
                {group.length === 1 && (
                  <Button variant="outline" onClick={() => setAsking(group[0])} disabled={!!busy}>
                    Pedir para remarcar
                  </Button>
                )}
              </div>
              {group.length > 1 && <p className="text-sm text-muted-foreground">Não pode em algum dia? Peça para remarcar só ele, na lista abaixo.</p>}
            </div>
          ))}
        </section>
      )}

      <section className="rounded-3xl border bg-card p-5">
        <h2 className="font-display text-lg font-bold">Próximas aulas</h2>
        <ul className="divide-y">
          {shown.map((l) => (
            <li key={l.id} className={cn('space-y-2 py-4', l.status === 'cancelada' && 'opacity-60')}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className={cn('font-display font-bold', l.status === 'cancelada' && 'line-through')}>{capitalize(lessonWhen(l.starts_at))}</p>
                  <p className="text-sm text-muted-foreground">{l.minutes} minutos</p>
                  {l.place && (
                    <p className="flex items-center gap-1 text-sm text-muted-foreground">
                      <MapPin className="h-3.5 w-3.5 shrink-0" /> <span className="truncate">{l.place}</span>
                    </p>
                  )}
                </div>
                <LessonStatusBadge status={l.status} as="aluno" />
              </div>
              {l.status === 'remarcar' ? (
                <div className="space-y-2">
                  <p className="text-sm">
                    {l.proposed_at ? `Você pediu ${lessonWhen(l.proposed_at)}.` : 'Você pediu outro horário.'} {personalName} ainda vai responder.
                  </p>
                  <Button size="sm" variant="outline" className="h-11" onClick={() => confirm([l])} disabled={!!busy}>
                    Manter o horário original
                  </Button>
                </div>
              ) : (
                l.status !== 'cancelada' && (
                  <Button size="sm" variant="ghost" className="-ml-3 h-11 text-muted-foreground" onClick={() => setAsking(l)} disabled={!!busy}>
                    Pedir para remarcar
                  </Button>
                )
              )}
            </li>
          ))}
        </ul>
        {!all && lessons.length > FIRST && (
          <Button variant="outline" className="w-full" onClick={() => setAll(true)}>
            Ver mais {plural(lessons.length - FIRST, 'aula')}
          </Button>
        )}
      </section>

      <Dialog open={!!asking} onOpenChange={(v) => !v && setAsking(null)}>
        <DialogContent>{asking && <AskForm lesson={asking} personalName={personalName} close={() => setAsking(null)} refresh={() => startRefresh(() => router.refresh())} />}</DialogContent>
      </Dialog>
    </>
  );
}

function AskForm({ lesson, personalName, close, refresh }: { lesson: Lesson; personalName: string; close: () => void; refresh: () => void }) {
  const today = dayInBrasilia(new Date());
  const [day, setDay] = useState('');
  const [time, setTime] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!!day !== !!time) {
      toast.error(day ? 'Escolha também a hora' : 'Escolha também o dia');
      return;
    }
    if (day && Date.parse(`${day}T${time}:00-03:00`) <= Date.now()) {
      toast.error('Escolha um horário que ainda não passou');
      return;
    }
    setSaving(true);
    const { error } = await createClient().rpc('lesson_ask_change', {
      p_id: lesson.id,
      p_seen: lesson.updated_at,
      p_day: day || null,
      p_time: time || null,
      p_note: note || null,
    });
    setSaving(false);
    if (error) toast.error('Não foi possível enviar', { description: lessonError(error.message) });
    else {
      notifyServer('aula', [lesson.id]);
      toast.success('Pedido enviado');
    }
    close();
    refresh();
  }

  return (
    <form onSubmit={send} className="space-y-4">
      <DialogHeader>
        <DialogTitle>Pedir para remarcar</DialogTitle>
        <DialogDescription>
          Aula {lessonWhen(lesson.starts_at)}. Sugira outro horário ou deixe em branco para {personalName} escolher.
        </DialogDescription>
      </DialogHeader>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="novo-dia">Novo dia</Label>
          <Input id="novo-dia" type="date" min={today} max={addDays(today, 365)} value={day} onChange={(e) => setDay(e.target.value)} className="appearance-none px-3" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="nova-hora">Nova hora</Label>
          <Input id="nova-hora" type="time" value={time} onChange={(e) => setTime(e.target.value)} className="appearance-none px-3" />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="recado">Recado (opcional)</Label>
        <Input id="recado" maxLength={200} placeholder="Tenho reunião nesse dia" value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
      <DialogFooter className="gap-2">
        <Button type="button" variant="ghost" onClick={close} disabled={saving}>
          Voltar
        </Button>
        <Button type="submit" variant="accent" disabled={saving}>
          {saving && <Loader2 className="animate-spin" />} Enviar pedido
        </Button>
      </DialogFooter>
    </form>
  );
}
