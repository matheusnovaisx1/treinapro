'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Loader2, UserMinus } from 'lucide-react';
import { toast } from 'sonner';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';

/** Encerra o vínculo entre aluno e personal, a pedido de qualquer um dos dois. */
export function EndLinkCard({ studentId, otherName, as }: { studentId: string; otherName: string; as: 'aluno' | 'personal' }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  async function end() {
    setBusy(true);
    const { error } = await createClient().rpc('end_personal_link', { p_student_id: studentId });
    if (error) {
      setBusy(false);
      toast.error('Não foi possível encerrar', { description: 'Verifique sua internet e tente de novo.' });
      return;
    }
    toast.success(as === 'aluno' ? 'Pronto! Agora você treina por conta própria.' : `Acompanhamento de ${otherName} encerrado.`);
    router.push(as === 'aluno' ? '/aluno/dashboard' : '/personal/alunos');
    router.refresh();
  }

  const points =
    as === 'aluno'
      ? [
          'Seus treinos, histórico, sequência e medalhas continuam com você.',
          `${otherName} deixa de ver seus dados e recebe um aviso.`,
          'O chat fecha, as aulas marcadas saem da agenda, e você passa a escolher e editar seu treino.',
        ]
      : [
          'O aluno continua com os treinos e o histórico, e recebe um aviso.',
          'Você deixa de ver os dados dele. Suas anotações sobre ele e as aulas marcadas são apagadas.',
          'A vaga no seu plano fica livre. Para voltar, basta um novo convite.',
        ];

  return (
    <Card>
      <CardContent className="flex flex-wrap items-center justify-between gap-3 p-5">
        <div className="min-w-0">
          <p className="font-medium">{as === 'aluno' ? `Seu personal é ${otherName}` : 'Não treina mais com você?'}</p>
          <p className="text-sm text-muted-foreground">
            {as === 'aluno' ? 'Para trocar, abra o link de convite do novo personal.' : 'Encerre o acompanhamento e libere a vaga.'}
          </p>
        </div>
        <Dialog open={open} onOpenChange={(v) => !busy && setOpen(v)}>
          <DialogTrigger asChild>
            <Button variant="outline">
              <UserMinus className="h-4 w-4" /> Encerrar acompanhamento
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Encerrar com {otherName}?</DialogTitle>
              <DialogDescription>O que acontece depois:</DialogDescription>
            </DialogHeader>
            <ul className="space-y-2.5 text-sm">
              {points.map((line) => (
                <li key={line} className="flex gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden /> {line}
                </li>
              ))}
            </ul>
            <DialogFooter className="gap-2">
              <Button variant="ghost" onClick={() => setOpen(false)} disabled={busy}>
                Voltar
              </Button>
              <Button variant="destructive" onClick={end} disabled={busy}>
                {busy && <Loader2 className="h-4 w-4 animate-spin" />} Encerrar
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}
