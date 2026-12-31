'use client';

import { Fragment, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Send, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { notifyServer } from '@/lib/notify-client';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { chatDay } from '@/lib/chat';
import { timeInBrasilia } from '@/lib/lessons';
import { cn } from '@/lib/utils';

type Message = { id: string; sender_id: string; receiver_id: string; text: string; created_at: string };

export function ChatThread({
  currentUserId,
  otherUserId,
  initialText = '',
}: {
  currentUserId: string;
  otherUserId: string;
  /** Texto já escrito no campo, para a pessoa mudar antes de enviar. */
  initialText?: string;
}) {
  const supabase = createClient();
  const router = useRouter();
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState(initialText);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const opened = useRef(false);

  useEffect(() => {
    // Marca como lidas as mensagens recebidas nesta conversa (para o badge).
    const markRead = async () => {
      await supabase
        .from('messages')
        .update({ read_at: new Date().toISOString() })
        .eq('receiver_id', currentUserId)
        .eq('sender_id', otherUserId)
        .is('read_at', null);
      window.dispatchEvent(new Event('menu-counts-changed'));
      router.refresh();
    };

    async function loadMessages() {
      const { data } = await supabase
        .from('messages')
        .select('*')
        .or(
          `and(sender_id.eq.${currentUserId},receiver_id.eq.${otherUserId}),and(sender_id.eq.${otherUserId},receiver_id.eq.${currentUserId})`
        )
        .order('created_at', { ascending: true });

      setMessages((data as any) ?? []);
      setLoading(false);

      await markRead();
    }
    loadMessages();

    const channel = supabase
      .channel(`chat-${[currentUserId, otherUserId].sort().join('-')}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, (payload) => {
        const msg = payload.new as Message;
        const belongsToThread =
          (msg.sender_id === currentUserId && msg.receiver_id === otherUserId) ||
          (msg.sender_id === otherUserId && msg.receiver_id === currentUserId);
        // Dedupe: a própria mensagem enviada já foi adicionada localmente (optimistic).
        if (belongsToThread) {
          setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
          if (msg.receiver_id === currentUserId && document.visibilityState === 'visible') markRead();
        }
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [currentUserId, otherUserId, supabase, router]);

  useEffect(() => {
    // Abre já no fim da conversa; só mensagem nova desliza. Rola a lista, não a página.
    const list = listRef.current;
    if (!messages.length || !list) return;
    list.scrollTo({ top: list.scrollHeight, behavior: opened.current ? 'smooth' : 'instant' });
    opened.current = true;
  }, [messages]);

  async function handleSend() {
    if (!text.trim() || sending) return;
    setSending(true);
    // Insere e já recebe a linha criada, para adicionar na hora (não depende do
    // eco do realtime — assim a mensagem aparece na hora mesmo se o realtime
    // estiver desabilitado). O dedupe por id no handler evita duplicar.
    const { data, error } = await supabase
      .from('messages')
      .insert({ sender_id: currentUserId, receiver_id: otherUserId, text: text.trim() })
      .select()
      .single();
    setSending(false);

    if (error) {
      toast.error('Não foi possível enviar a mensagem. Tente de novo.');
      return;
    }
    setText('');
    if (data) {
      const msg = data as Message;
      notifyServer('mensagem', [msg.id]);
      setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
    }
  }

  return (
    <div className="flex h-[calc(100dvh-11.875rem-env(safe-area-inset-bottom)-env(safe-area-inset-top))] min-h-72 flex-col overflow-hidden rounded-3xl bg-card lg:h-[calc(100dvh-9rem)]">
      <div ref={listRef} className="flex-1 overflow-y-auto overscroll-contain p-4">
        {loading && <Loader2 className="mx-auto h-5 w-5 animate-spin text-muted-foreground" />}
        {!loading && !messages.length && <p className="py-6 text-center text-sm text-muted-foreground">Diga olá 👋</p>}
        {messages.map((m, i) => {
          const mine = m.sender_id === currentUserId;
          const before = messages[i - 1];
          const day = chatDay(m.created_at);
          const newDay = !before || chatDay(before.created_at) !== day;
          return (
            <Fragment key={m.id}>
              {newDay && <p className="pb-2 pt-4 text-center text-xs font-bold text-muted-foreground first:pt-0">{day}</p>}
              <div className={cn('flex', mine ? 'justify-end' : 'justify-start', !newDay && (before.sender_id === m.sender_id ? 'mt-1' : 'mt-3'))}>
                <div
                  className={cn(
                    'max-w-[80%] rounded-[1.25rem] px-4 py-2',
                    mine ? 'rounded-br-md bg-accent text-accent-foreground' : 'rounded-bl-md bg-foreground/10'
                  )}
                >
                  <p className={cn('whitespace-pre-wrap break-words', mine && 'font-semibold')}>{m.text}</p>
                  <time dateTime={m.created_at} className={cn('mt-0.5 block text-right text-[11px] leading-none', mine ? 'font-semibold opacity-80' : 'text-muted-foreground')}>
                    {timeInBrasilia(m.created_at)}
                  </time>
                </div>
              </div>
            </Fragment>
          );
        })}
      </div>

      <div className="flex items-center gap-2 p-3">
        <Input
          placeholder="Mensagem"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSend()}
        />
        <Button size="icon" variant="accent" className="h-12 w-12 shrink-0" onClick={handleSend} disabled={sending} aria-label="Enviar mensagem">
          <Send className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
