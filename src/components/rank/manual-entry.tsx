'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { Dumbbell, HeartPulse, Loader2, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { MANUAL_RULES, RANK_RULES, type DayOption } from '@/lib/rank';
import { createClient } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';

type Kind = 'musculacao' | 'aerobico';
export type ManualEntry = { id: string; kind: Kind; day: string; minutes: number };

const KINDS = [
  { value: 'musculacao', label: 'Musculação', icon: Dumbbell },
  { value: 'aerobico', label: 'Aeróbico', icon: HeartPulse },
] as const;

const ERRORS: Record<string, string> = {
  MANUAL_CLOSED: 'O registro manual foi desligado.',
  INVALID_DAY: 'Escolha um dos últimos 7 dias.',
  DAY_LIMIT: 'Você já fez 5 registros neste dia.',
};

/** Registro de treino digitado, disponível só enquanto o app está em teste. */
export function ManualEntryCard({ days, entries }: { days: DayOption[]; entries: ManualEntry[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<Kind>('musculacao');
  const [day, setDay] = useState(days[0].value);
  const [minutes, setMinutes] = useState('');
  const [busy, setBusy] = useState(false);

  // Vem do fim de um treino feito no app, com os minutos prontos para conferir.
  const params = useSearchParams();
  const suggested = params.get('registrar');
  useEffect(() => {
    const value = Math.round(Number(suggested));
    if (!suggested || !(value >= MANUAL_RULES.minMinutes)) return;
    setKind('musculacao');
    setMinutes(String(Math.min(value, MANUAL_RULES.maxMinutes)));
    setOpen(true);
    // Sai do endereço para não abrir de novo ao recarregar.
    const next = new URLSearchParams(window.location.search);
    next.delete('registrar');
    window.history.replaceState(null, '', next.size ? `?${next}` : window.location.pathname);
  }, [suggested]);

  const total = entries.filter((e) => e.day === day).reduce((sum, e) => sum + e.minutes, Number(minutes) || 0);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await createClient().rpc('rank_manual_add', { p_kind: kind, p_day: day, p_minutes: Number(minutes) });
    setBusy(false);
    if (error) {
      const known = Object.keys(ERRORS).find((code) => error.message.includes(code));
      toast.error(known ? ERRORS[known] : 'Não foi possível registrar. Tente de novo.');
      return;
    }
    // Avisa os amigos que esta pessoa acabou de passar, como no envio do app Saúde.
    fetch('/api/rank/avisos', { method: 'POST', keepalive: true }).catch(() => {});
    toast.success('Treino registrado no rank!');
    setMinutes('');
    setOpen(false);
    router.refresh();
  }

  async function remove(id: string) {
    setBusy(true);
    const { error } = await createClient().rpc('rank_manual_remove', { p_id: id });
    setBusy(false);
    if (error) {
      toast.error('Não foi possível apagar. Tente de novo.');
      return;
    }
    toast.success('Registro apagado.');
    router.refresh();
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setDay(days[0].value);
      }}
    >
      <DialogTrigger asChild>
        <Button className="h-14 flex-1 rounded-2xl bg-accent-foreground text-base font-extrabold text-accent">
          <Plus /> Registrar treino
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Registrar treino</DialogTitle>
          <DialogDescription>
            Só durante os testes. Aparece no rank com a marca “manual” e não vale medalha.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={save} className="space-y-4">
          <fieldset>
            <legend className="mb-1.5 text-sm font-medium">O que você treinou?</legend>
            <div className="grid grid-cols-2 gap-2">
              {KINDS.map(({ value, label, icon: Icon }) => (
                <label
                  key={value}
                  className={cn(
                    'flex h-14 cursor-pointer items-center justify-center gap-2 rounded-2xl border border-transparent bg-foreground/[0.07] text-sm font-bold sm:text-base has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring',
                    kind === value && 'border-accent bg-accent text-accent-foreground'
                  )}
                >
                  <input type="radio" name="kind" value={value} checked={kind === value} onChange={() => setKind(value)} className="sr-only" />
                  <Icon className="h-5 w-5" /> {label}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="space-y-1.5">
            <Label htmlFor="manual-day">Quando?</Label>
            <select
              id="manual-day"
              value={day}
              onChange={(e) => setDay(e.target.value)}
              className="h-11 w-full rounded-[0.875rem] border border-input bg-background px-4 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {days.map((d) => (
                <option key={d.value} value={d.value}>
                  {d.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="manual-minutes">Quantos minutos?</Label>
            <Input
              id="manual-minutes"
              type="number"
              inputMode="numeric"
              required
              min={MANUAL_RULES.minMinutes}
              max={MANUAL_RULES.maxMinutes}
              step={1}
              value={minutes}
              onChange={(e) => setMinutes(e.target.value)}
            />
            <div className="grid grid-cols-4 gap-2">
              {[20, 30, 45, 60].map((m) => (
                <Button key={m} type="button" variant="secondary" className="h-11 px-0" onClick={() => setMinutes(String(m))}>
                  {m} min
                </Button>
              ))}
            </div>
            <p className="text-sm text-muted-foreground">
              {minutes && total < RANK_RULES.minMinutes
                ? `O dia só pontua a partir de ${RANK_RULES.minMinutes} minutos.`
                : `Contam até ${RANK_RULES.maxMinutes} minutos por dia.`}
            </p>
          </div>

          <Button type="submit" variant="accent" size="lg" className="w-full" disabled={busy}>
            {busy && <Loader2 className="animate-spin" />} Salvar no rank
          </Button>
        </form>

        {!!entries.length && (
          <div>
            <h3 className="mb-2 font-bold">Seus registros dos últimos 7 dias</h3>
            <ul className="space-y-1.5">
              {entries.map((e) => {
                const label = `${KINDS.find((k) => k.value === e.kind)!.label}, ${e.minutes} min`;
                const when = days.find((d) => d.value === e.day)?.label ?? e.day;
                return (
                  <li key={e.id} className="flex items-center justify-between gap-2 rounded-2xl bg-muted pl-3 text-sm">
                    <span className="min-w-0 py-2">
                      <span className="block font-bold">{label}</span>
                      <span className="text-muted-foreground">{when}</span>
                    </span>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="h-11 w-11 shrink-0"
                      disabled={busy}
                      aria-label={`Apagar ${label}, ${when}`}
                      onClick={() => remove(e.id)}
                    >
                      <Trash2 />
                    </Button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
