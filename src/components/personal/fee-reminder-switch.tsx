'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Switch } from '@/components/ui/switch';
import { createClient } from '@/lib/supabase/client';

export function FeeReminderSwitch({ initial }: { initial: boolean }) {
  const [on, setOn] = useState(initial);
  const [busy, setBusy] = useState(false);

  async function toggle(next: boolean) {
    setOn(next);
    setBusy(true);
    const { error } = await createClient().rpc('fee_set_reminders', { p_on: next });
    setBusy(false);
    if (error) {
      setOn(!next);
      toast.error('Não foi possível salvar. Tente de novo.');
    }
  }

  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 p-4">
      <span>
        <span className="block font-bold">Lembrar os alunos sozinho</span>
        <span className="block text-sm text-muted-foreground">
          O app avisa no celular do aluno 2 dias antes, no dia e 3 dias depois. Chega para quem ligou os avisos.
        </span>
      </span>
      <Switch checked={on} onCheckedChange={toggle} disabled={busy} aria-label="Lembrar os alunos sozinho" />
    </label>
  );
}
