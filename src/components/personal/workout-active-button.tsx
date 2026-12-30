'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { CirclePause, CirclePlay } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { createClient } from '@/lib/supabase/client';
import { endOtherRoutines } from '@/lib/workouts';

/** Encerra um treino do aluno ou volta a usar um antigo. Nada é apagado. */
export function WorkoutActiveButton({
  workout,
  studentId,
}: {
  workout: { id: string; is_active: boolean; is_extra: boolean };
  studentId: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function toggle() {
    setBusy(true);
    const supabase = createClient();
    const activate = !workout.is_active;
    let { error } = await supabase.from('workouts').update({ is_active: activate }).eq('id', workout.id);
    if (!error && activate && !workout.is_extra) ({ error } = await endOtherRoutines(supabase, [studentId], [workout.id]));
    setBusy(false);
    if (error) {
      toast.error('Não foi possível mudar o treino. Tente de novo.');
      return;
    }
    toast.success(activate ? 'O aluno já vê este treino.' : 'Treino encerrado. O histórico continua salvo.');
    router.refresh();
  }

  return (
    <Button size="sm" variant="ghost" disabled={busy} onClick={toggle}>
      {workout.is_active ? <CirclePause className="h-4 w-4" /> : <CirclePlay className="h-4 w-4" />}
      {workout.is_active ? 'Encerrar' : 'Usar de novo'}
    </Button>
  );
}
