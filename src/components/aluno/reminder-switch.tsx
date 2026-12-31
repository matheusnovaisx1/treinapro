'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Card, CardContent } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { createClient } from '@/lib/supabase/client';

/** Liga e desliga os lembretes no celular. O aviso de amigo é desligado no rank. */
export function ReminderSwitch({
  initial,
  title = 'Lembretes de treino',
  text = 'Sequência para acabar, desafio quase ganho e, se você parou, um convite por semana. O aviso de amigos fica em Rank, Amigos.',
}: {
  initial: boolean;
  title?: string;
  text?: string;
}) {
  const [on, setOn] = useState(initial);
  const [busy, setBusy] = useState(false);

  async function toggle(next: boolean) {
    setOn(next);
    setBusy(true);
    const { error } = await createClient().rpc('push_set_reminders', { p_on: next });
    setBusy(false);
    if (!error) return;
    setOn(!next);
    toast.error('Não foi possível mudar os avisos. Tente de novo.');
  }

  return (
    <Card>
      <CardContent className="p-5">
        <label className="flex cursor-pointer items-center justify-between gap-4">
          <span>
            <span className="block font-medium">{title}</span>
            <span className="block text-sm text-muted-foreground">{text}</span>
          </span>
          <Switch checked={on} onCheckedChange={toggle} disabled={busy} aria-label={title} />
        </label>
      </CardContent>
    </Card>
  );
}
