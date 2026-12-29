'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Share2 } from 'lucide-react';
import { toast } from 'sonner';
import { shareLink } from '@/components/rank/share-link';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { createClient } from '@/lib/supabase/client';
import { PERSONAL_RULES } from '@/lib/rank';

/** Para o aluno com personal: quanto ele já ajuda a turma, e a escolha de não somar. */
export function MyPersonalCard({
  joined,
  mine,
}: {
  joined: boolean;
  mine: { display_name: string | null; my_days: number; counts: boolean };
}) {
  const router = useRouter();
  const [on, setOn] = useState(mine.counts);
  const [saving, setSaving] = useState(false);

  async function toggle(next: boolean) {
    setOn(next);
    setSaving(true);
    const { error } = await createClient().rpc('rank_set_personal_share', { p_on: next });
    setSaving(false);
    if (error) {
      setOn(!next);
      toast.error('Não foi possível salvar. Tente de novo.');
      return;
    }
    router.refresh();
  }

  const missing = PERSONAL_RULES.minDays - mine.my_days;
  const text = !mine.display_name
    ? 'Seu personal ainda não entrou nesta disputa. Que tal chamar?'
    : !joined
      ? `Entre no rank e some pontos para a turma de ${mine.display_name}.`
      : !on
        ? `Seus pontos não estão somando para a turma de ${mine.display_name}.`
        : missing > 0
          ? `${missing === 1 ? 'Falta 1 dia' : `Faltam ${missing} dias`} de treino para você somar para a turma de ${mine.display_name}.`
          : `Você já soma para a turma de ${mine.display_name}: ${mine.my_days} dias de treino neste mês.`;

  return (
    <Card>
      <CardContent className="space-y-4 p-4 sm:p-6">
        <p className="font-bold">{text}</p>
        {!mine.display_name && (
          <Button
            variant="secondary"
            className="h-11 w-full"
            onClick={() => shareLink('Entra no rank dos personais do TreinaPro? Quero somar pontos para a nossa turma!', '/personal/rank')}
          >
            <Share2 /> Chamar meu personal
          </Button>
        )}
        {joined && (
          <label className="flex items-center justify-between gap-4 border-t pt-4">
            <span>
              <span className="block font-bold">Somar para o meu personal</span>
              <span className="block text-sm text-muted-foreground">Seu nome e seus pontos não aparecem na turma.</span>
            </span>
            <Switch checked={on} disabled={saving} onCheckedChange={toggle} />
          </label>
        )}
      </CardContent>
    </Card>
  );
}
