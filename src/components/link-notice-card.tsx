'use client';

import { useState } from 'react';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { createClient } from '@/lib/supabase/client';

/** Conta uma vez, a quem não pediu, que o acompanhamento terminou. */
export function LinkNoticeCard({ notices, to }: { notices: { other_name: string | null }[]; to: 'aluno' | 'personal' }) {
  const [hidden, setHidden] = useState(false);
  if (hidden || !notices.length) return null;

  const names = notices.map((n) => n.other_name ?? (to === 'aluno' ? 'Seu personal' : 'Um aluno'));

  function close() {
    setHidden(true);
    void createClient().rpc('link_notices_seen').then();
  }

  return (
    <section aria-label="Acompanhamento encerrado" className="flex items-start gap-3 rounded-3xl border bg-card p-4">
      <div className="min-w-0 flex-1">
        <h2 className="font-display font-bold">
          {to === 'aluno'
            ? `${names[0]} encerrou o acompanhamento`
            : names.length === 1
              ? `${names[0]} não treina mais com você`
              : `${names.length} alunos não treinam mais com você`}
        </h2>
        <p className="text-sm text-muted-foreground">
          {to === 'aluno'
            ? 'Seus treinos e seu histórico continuam aqui, e agora você pode editar ou trocar o treino. Se tiver outro personal, peça o link de convite dele.'
            : names.length === 1
              ? 'O acompanhamento foi encerrado pelo aluno, e a vaga no seu plano ficou livre.'
              : `${names.join(', ')}. As vagas no seu plano ficaram livres.`}
        </p>
      </div>
      <Button size="icon" variant="ghost" className="h-11 w-11 shrink-0" aria-label="Fechar aviso" onClick={close}>
        <X />
      </Button>
    </section>
  );
}
