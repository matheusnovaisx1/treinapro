'use client';

import { Conversation } from './conversation';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { createClient } from '@/lib/supabase/client';
import type { Database } from '@/lib/supabase/database.types';

type Mine = Database['public']['Functions']['contact_requests_mine']['Returns'][number];

function statusText(r: Mine) {
  if (r.status === 'aceito') return r.invite_token ? 'Aceitou você como aluno. Falta só confirmar.' : 'Aceitou você. Peça o link de convite na conversa.';
  if (r.status === 'chamado') return 'O personal já respondeu. Abra a conversa.';
  if (r.status === 'recusado') return 'Não tem vaga agora. Que tal pedir a outro personal?';
  return 'Consulta enviada. Converse por aqui.';
}

export function MyRequests({ requests }: { requests: Mine[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);

  async function cancel(id: string) {
    setBusy(id);
    const { error } = await createClient().rpc('contact_request_cancel', { p_id: id });
    setBusy(null);
    if (error) {
      toast.error('Não foi possível cancelar. Tente de novo.');
      return;
    }
    toast.success('Pedido cancelado. O personal não vê mais seu contato no app.');
    router.refresh();
  }

  return (
    <Card>
      <CardContent className="p-4 sm:p-6">
        <h2 className="font-display text-xl font-extrabold">Seus pedidos</h2>
        <ul className="mt-2 divide-y">
          {requests.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-3 py-3">
              <div className="min-w-0 flex-1 basis-52">
                <p className="truncate font-bold">{r.personal_name}</p>
                <p className="text-sm text-muted-foreground">{statusText(r)}</p>
              </div>
              {r.status !== 'recusado' && <Conversation id={r.id} name={r.personal_name} />}
              {r.invite_token && (
                <Button variant="accent" className="h-11" asChild>
                  <Link href={`/convite/${r.invite_token}`}>Treinar junto</Link>
                </Button>
              )}
              {r.status !== 'recusado' && (
                <Button variant="ghost" className="h-11" disabled={busy === r.id} onClick={() => cancel(r.id)}>
                  Cancelar
                </Button>
              )}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
