'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { parseBRL } from '@/lib/fees';
import { createClient } from '@/lib/supabase/client';

export type FeeStudent = { student_id: string; name: string | null; amount_cents: number | null; due_day: number | null };

/** Valor e dia de vencimento de um aluno. */
export function FeeDialog({ student, children }: { student: FeeStudent; children: React.ReactNode }) {
  const router = useRouter();
  const current = student.amount_cents;
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState(current ? (current / 100).toFixed(2).replace('.', ',') : '');
  const [day, setDay] = useState(student.due_day ? String(student.due_day) : '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function run(call: () => PromiseLike<{ error: unknown }>, done: string) {
    setSaving(true);
    const { error: failed } = await call();
    setSaving(false);
    if (failed) return void toast.error('Não foi possível salvar. Tente de novo.');
    toast.success(done);
    setOpen(false);
    router.refresh();
  }

  function save(e: React.FormEvent) {
    e.preventDefault();
    const cents = parseBRL(amount);
    const dueDay = Number(day);
    if (!cents || cents < 100 || cents > 1_000_000) return setError('Digite um valor entre R$ 1 e R$ 10.000.');
    if (!Number.isInteger(dueDay) || dueDay < 1 || dueDay > 31) return setError('Digite um dia de 1 a 31.');
    run(
      () => createClient().rpc('fee_set', { p_student: student.student_id, p_amount_cents: cents, p_due_day: dueDay }),
      current ? 'Mensalidade atualizada.' : 'Mensalidade criada.'
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Mensalidade de {student.name ?? 'aluno'}</DialogTitle>
          <DialogDescription>
            {current ? 'A mudança vale para o que ainda não venceu.' : 'A cobrança aparece sozinha todo mês, para você e para o aluno.'}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={save} className="space-y-4" onChange={() => setError('')}>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="fee-amount">Valor (R$)</Label>
              <Input
                id="fee-amount"
                required
                className="h-11"
                inputMode="decimal"
                placeholder="200,00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="fee-day">Vence todo dia</Label>
              <Input
                id="fee-day"
                required
                className="h-11"
                inputMode="numeric"
                maxLength={2}
                placeholder="10"
                value={day}
                onChange={(e) => setDay(e.target.value.replace(/\D/g, ''))}
              />
            </div>
          </div>
          {Number(day) > 28 && <p className="text-xs text-muted-foreground">Nos meses mais curtos, vence no último dia.</p>}
          {error && (
            <p role="alert" className="text-sm font-medium text-destructive">
              {error}
            </p>
          )}
          <Button type="submit" variant="accent" size="lg" className="w-full" disabled={saving}>
            Salvar
          </Button>
          {!!current && (
            <Button
              type="button"
              variant="ghost"
              className="w-full"
              disabled={saving}
              onClick={() => run(() => createClient().rpc('fee_stop', { p_student: student.student_id }), 'Cobrança encerrada. O que já venceu continua na lista.')}
            >
              Parar de cobrar
            </Button>
          )}
        </form>
      </DialogContent>
    </Dialog>
  );
}
