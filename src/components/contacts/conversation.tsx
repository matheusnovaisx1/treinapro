'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { MessageCircle, Send } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { createClient } from '@/lib/supabase/client';

export function Conversation({ id, name }: { id: string; name: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="accent" className="h-11" aria-label={`Conversar com ${name}`}>
          <MessageCircle /> Conversar
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="break-words">{name}</DialogTitle>
          <DialogDescription>
            Conversa privada por até 60 dias desde o pedido. Ao iniciar o acompanhamento, use o chat de treinos.
          </DialogDescription>
        </DialogHeader>
        {open && <Thread id={id} />}
      </DialogContent>
    </Dialog>
  );
}

function Thread({ id }: { id: string }) {
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const log = useRef<HTMLDivElement>(null);
  const { data, error, refetch } = useQuery({
    queryKey: ['contact-thread', id],
    queryFn: async ({ signal }) => {
      const result = await createClient().rpc('contact_thread', { p_id: id }).abortSignal(signal);
      if (result.error) throw result.error;
      return result.data;
    },
    gcTime: 0,
    retry: false,
    refetchInterval: 5000,
    refetchOnWindowFocus: true,
  });
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [data?.length]);

  useEffect(() => {
    const ids = data?.filter(m => !m.mine && m.id !== id).map(m => m.id);
    if (!ids?.length || error) return;
    function markSeen() {
      if (document.visibilityState !== 'visible') return;
      void createClient().rpc('contact_messages_seen', { p_id: id, p_ids: ids! }).then(({ error }) => {
        if (!error) window.dispatchEvent(new Event('menu-counts-changed'));
      });
    }
    markSeen();
    document.addEventListener('visibilitychange', markSeen);
    return () => document.removeEventListener('visibilitychange', markSeen);
  }, [id, data, error]);

  async function send(event: FormEvent) {
    event.preventDefault();
    if (!draft.trim() || sending) return;
    setSending(true);
    try {
      const result = await createClient().rpc('contact_message_send', { p_id: id, p_body: draft.trim() });
      if (result.error) throw result.error;
      setDraft('');
      await refetch();
    } catch {
      toast.error('Mensagem não enviada. Confira se o pedido ainda está aberto.');
    } finally {
      setSending(false);
    }
  }

  if (error) return <p role="alert">Conversa indisponível. Confira se o pedido ainda está aberto.</p>;
  if (!data) return <p role="status">Carregando conversa…</p>;
  return (
    <>
      <div ref={log} role="log" aria-label="Mensagens" className="flex max-h-[42dvh] min-h-32 flex-col gap-2 overflow-y-auto">
        {!data.length && <p className="text-sm text-muted-foreground">Comece a conversa sobre horários, valores e objetivos.</p>}
        {data.map(m => (
          <div key={m.id} className={`max-w-[88%] rounded-2xl px-4 py-2 ${m.mine ? 'self-end bg-accent text-accent-foreground' : 'self-start bg-muted'}`}>
            <p className="whitespace-pre-wrap break-words"><span className="sr-only">{m.mine ? 'Você' : 'Resposta'}: </span>{m.body}</p>
            <time className="block text-right text-xs opacity-75" dateTime={m.created_at}>
              {new Date(m.created_at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
            </time>
          </div>
        ))}
      </div>
      <form onSubmit={send} className="flex items-end gap-2">
        <textarea className="min-w-0 flex-1 rounded-xl border bg-background p-3" rows={2} aria-label="Mensagem"
          placeholder="Escreva sua mensagem" maxLength={1000} value={draft} disabled={sending} onChange={e => setDraft(e.target.value)} />
        <Button type="submit" size="icon" className="h-12 w-12" aria-label="Enviar mensagem" disabled={sending || !draft.trim()}><Send /></Button>
      </form>
    </>
  );
}
