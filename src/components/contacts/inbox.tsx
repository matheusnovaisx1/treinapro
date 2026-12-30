'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { MessageCircle } from 'lucide-react';
import { toast } from 'sonner';
import { UpgradeModal } from '@/components/personal/upgrade-modal';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { CONTACT_GOALS } from '@/lib/contacts';
import { DF_REGIONS } from '@/lib/df-regions';
import type { PlanId } from '@/lib/plans';
import type { Database } from '@/lib/supabase/database.types';
import { whatsappLink } from '@/lib/whatsapp';

type Contact = Database['public']['Functions']['contact_requests_inbox']['Returns'][number];

export function ContactInbox({ contacts, plan, paidOpen }: { contacts: Contact[]; plan: PlanId; paidOpen: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [refusing, setRefusing] = useState<string | null>(null);
  const [upgradeOpen, setUpgradeOpen] = useState(false);

  async function answer(id: string, status: 'chamado' | 'aceito' | 'recusado') {
    setBusy(id);
    const res = await fetch('/api/contatos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ acao: 'responder', id, status }),
      keepalive: true, // o WhatsApp abre por cima logo depois
    }).catch(() => null);
    setBusy(null);
    if (res?.status === 402) {
      setUpgradeOpen(true);
      return;
    }
    if (!res?.ok) {
      const body = await res?.json().catch(() => null);
      if (body?.error === 'NOT_FOUND') toast.error('Este pedido foi cancelado ou venceu.');
      else if (status !== 'chamado') toast.error('Não foi possível responder. Tente de novo.');
    } else if (status === 'aceito') toast.success('Aceito! Agora a pessoa confirma no app dela e entra na sua lista.');
    else if (status === 'recusado') toast.success('Pedido recusado. O contato foi apagado.');
    setRefusing(null);
    router.refresh();
  }

  return (
    <>
      <ul className="space-y-3">
        {contacts.map((c) => {
          const first = c.student_name.split(' ')[0];
          const details = [c.region_id && DF_REGIONS[c.region_id], c.goal && CONTACT_GOALS[c.goal]].filter(Boolean).join(' · ');
          return (
            <li key={c.id}>
              <Card>
                <CardContent className="space-y-3 p-4 sm:p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="break-words font-display text-lg font-bold leading-tight">{c.student_name}</h3>
                      {details && <p className="text-sm">{details}</p>}
                    </div>
                    <p className="shrink-0 text-sm text-muted-foreground">
                      {new Date(c.created_at).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'America/Sao_Paulo' })}
                    </p>
                  </div>
                  {c.message && <p className="whitespace-pre-line break-words rounded-xl bg-muted px-4 py-3 text-sm">{c.message}</p>}
                  {c.status === 'aceito' && (
                    <p className="text-sm font-bold">Aceito. Falta {first} abrir o app e confirmar.</p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <Button variant={c.status === 'novo' ? 'accent' : 'secondary'} className="h-11" asChild>
                      <a
                        href={whatsappLink(c.phone, `Oi, ${first}! Vi seu pedido no TreinaPro. Vamos conversar sobre seu treino?`)}
                        target="_blank"
                        rel="noreferrer"
                        onClick={() => c.status === 'novo' && answer(c.id, 'chamado')}
                      >
                        <MessageCircle /> Chamar no WhatsApp
                      </a>
                    </Button>
                    {c.status !== 'aceito' && (
                      <Button
                        variant={c.status === 'chamado' ? 'accent' : 'outline'}
                        className="h-11"
                        disabled={busy === c.id}
                        onClick={() => answer(c.id, 'aceito')}
                      >
                        Aceitar como aluno
                      </Button>
                    )}
                    {refusing !== c.id && (
                      <Button variant="ghost" className="h-11" disabled={busy === c.id} onClick={() => setRefusing(c.id)}>
                        Recusar
                      </Button>
                    )}
                  </div>
                  {refusing === c.id && (
                    <div className="space-y-3 rounded-xl border p-4 text-sm">
                      <p>O contato de {first} será apagado, e a pessoa verá que você não tem vaga agora.</p>
                      <div className="flex gap-2">
                        <Button variant="destructive" className="h-11" disabled={busy === c.id} onClick={() => answer(c.id, 'recusado')}>
                          Recusar e apagar
                        </Button>
                        <Button variant="ghost" className="h-11" onClick={() => setRefusing(null)}>
                          Voltar
                        </Button>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            </li>
          );
        })}
      </ul>
      <UpgradeModal open={upgradeOpen} onOpenChange={setUpgradeOpen} currentPlan={plan} paidOpen={paidOpen} />
    </>
  );
}
