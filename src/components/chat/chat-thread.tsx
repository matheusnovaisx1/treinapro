'use client';

import { useEffect, useRef, useState } from 'react';
import { Send, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { notifyServer } from '@/lib/notify-client';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { cn, initials } from '@/lib/utils';

type Message = { id: string; sender_id: string; receiver_id: string; text: string; created_at: string };

export function ChatThread({
  currentUserId,
  otherUserId,
  otherName,
  initialText = '',
}: {
  currentUserId: string;
  otherUserId: string;
  otherName: string;
  /** Texto já escrito no campo, para a pessoa mudar antes de enviar. */
  initialText?: string;
}) {
  const supabase = createClient();
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState(initialText);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Marca como lidas as mensagens recebidas nesta conversa (para o badge).
    const markRead = async () => {
      await supabase
        .from('messages')
        .update({ read_at: new Date().toISOString() })
        .eq('receiver_id', currentUserId)
        .eq('sender_id', otherUserId)
        .is('read_at', null);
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
  }, [currentUserId, otherUserId, supabase]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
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
    <div className="flex h-[70vh] flex-col rounded-lg border bg-background">
      <div className="flex items-center gap-3 border-b p-4">
        <Avatar>
          <AvatarFallback>{initials(otherName)}</AvatarFallback>
        </Avatar>
        <span className="font-medium">{otherName}</span>
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto p-4">
        {loading && <Loader2 className="mx-auto h-5 w-5 animate-spin text-muted-foreground" />}
        {!loading && !messages.length && <p className="py-6 text-center text-sm text-muted-foreground">Diga olá 👋</p>}
        {messages.map((m) => (
          <div key={m.id} className={cn('flex', m.sender_id === currentUserId ? 'justify-end' : 'justify-start')}>
            <div
              className={cn(
                'max-w-[75%] rounded-lg px-3 py-2 text-sm',
                m.sender_id === currentUserId ? 'bg-accent text-accent-foreground' : 'bg-muted'
              )}
            >
              {m.text}
            </div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      <div className="flex items-center gap-2 border-t p-3">
        <Input
          placeholder="Escreva uma mensagem..."
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSend()}
        />
        <Button size="icon" variant="accent" onClick={handleSend} disabled={sending} aria-label="Enviar mensagem">
          <Send className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
