'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Check, ChevronDown, Loader2, Pencil, Send } from 'lucide-react';
import { toast } from 'sonner';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { notifyServer } from '@/lib/notify-client';
import { createClient } from '@/lib/supabase/client';
import type { TodayItem } from '@/lib/today';
import { cn, initials } from '@/lib/utils';

const FIRST = 3;

const TONE: Record<TodayItem['kind'], string> = {
  'sem-treino': 'font-bold text-accent',
  vence: 'font-bold text-accent',
  parado: 'text-muted-foreground',
  recorde: 'font-bold text-gold',
  treinou: 'text-success',
};

/** Quem precisa do personal hoje. A primeira mensagem já vem aberta; as outras abrem com um toque, e o envio é sempre com o texto à vista. */
export function TodayList({ items, userId }: { items: TodayItem[]; userId: string }) {
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, FIRST);

  return (
    <section className="rounded-3xl bg-card p-5">
      <div className="flex items-center justify-between gap-1">
        <h2 className="font-display text-lg font-bold">Quem precisa de você hoje</h2>
        <Button variant="ghost" size="sm" className="-mr-3 shrink-0 px-3" asChild>
          <Link href="/personal/alunos">Ver todos</Link>
        </Button>
      </div>

      {items.length ? (
        <ul className="mt-1 divide-y">
          {shown.map((item, i) => (
            <TodayRow key={item.studentId} item={item} userId={userId} first={i === 0} />
          ))}
        </ul>
      ) : (
        <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
          <Check className="h-5 w-5 shrink-0 text-success" /> Tudo em dia. Quando alguém treinar ou sumir, aparece aqui.
        </p>
      )}

      {!all && items.length > FIRST && (
        <Button variant="outline" className="mt-2 w-full" onClick={() => setAll(true)}>
          Ver mais {items.length - FIRST}
        </Button>
      )}
    </section>
  );
}

function TodayRow({ item, userId, first }: { item: TodayItem; userId: string; first: boolean }) {
  // Sem mensagem não há o que abrir: a ação fica à vista.
  const [open, setOpen] = useState(first || !item.message);
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');

  async function send() {
    if (state !== 'idle' || !item.message) return;
    setState('sending');
    const { data, error } = await createClient()
      .from('messages')
      .insert({ sender_id: userId, receiver_id: item.profileId, text: item.message })
      .select('id')
      .single();
    if (error) {
      setState('idle');
      toast.error('Não foi possível enviar a mensagem. Tente de novo.');
      return;
    }
    setState('sent');
    notifyServer('mensagem', [data.id]);
  }

  return (
    <li className="space-y-3 py-4">
      <div className="flex items-center gap-2">
        <Link href={`/personal/alunos/${item.studentId}`} className="flex min-w-0 flex-1 items-center gap-3">
          <Avatar className="h-11 w-11">
            <AvatarImage src={item.avatar ?? undefined} alt="" />
            <AvatarFallback>{initials(item.name)}</AvatarFallback>
          </Avatar>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-display font-bold">{item.name}</span>
            <span className={cn('block text-sm', TONE[item.kind])}>{item.text}</span>
          </span>
        </Link>
        {!open && (
          <Button variant="outline" size="sm" className="shrink-0 px-3" onClick={() => setOpen(true)} aria-expanded={false} aria-label={`Ver mensagem para ${item.name}`}>
            Mensagem <ChevronDown className="h-4 w-4" />
          </Button>
        )}
      </div>

      {open && item.message && state !== 'sent' && <p className="rounded-2xl bg-muted px-4 py-3 text-sm">{item.message}</p>}

      {open && (
        <div className="flex flex-wrap items-center gap-1.5">
          {state === 'sent' ? (
            <p role="status" className="flex items-center gap-2 text-sm font-bold text-success">
              <Check className="h-4 w-4" /> Mensagem enviada
            </p>
          ) : (
            item.message && (
              <>
                <Button variant="accent" size="sm" onClick={send} disabled={state === 'sending'} aria-label={`Enviar mensagem para ${item.name}`}>
                  {state === 'sending' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Enviar
                </Button>
                <Button variant="ghost" size="sm" className="px-3" asChild>
                  <Link
                    href={`/personal/alunos/${item.studentId}/chat?texto=${encodeURIComponent(item.message)}`}
                    aria-label={`Mudar a mensagem para ${item.name}`}
                  >
                    <Pencil className="h-4 w-4" /> Mudar
                  </Link>
                </Button>
              </>
            )
          )}
          {item.action && (
            <Button variant={item.message ? 'outline' : 'accent'} size="sm" asChild>
              <Link href={item.action.href}>{item.action.label}</Link>
            </Button>
          )}
        </div>
      )}
    </li>
  );
}
