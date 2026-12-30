'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, MessageCircle } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CONTACT_GOALS, MAX_REQUESTS, normalizePhone } from '@/lib/contacts';

const ERRORS: Record<string, string> = {
  NOT_LISTED: 'Este personal não está mais recebendo pedidos.',
  ALREADY_SENT: 'Você já pediu contato a este personal.',
  TOO_MANY: `Você já tem ${MAX_REQUESTS} pedidos abertos. Cancele um para pedir outro.`,
  INVALID_CONTACT: 'Confira seu nome e seu WhatsApp com DDD.',
};

/** O aluno escolhe o que contar. Só este personal recebe. */
export function RequestDialog({
  personal,
  regionId,
  suggestedName,
}: {
  personal: { id: string; name: string };
  regionId: number | null;
  suggestedName: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(suggestedName);
  const [phone, setPhone] = useState('');
  const [goal, setGoal] = useState('');
  const [message, setMessage] = useState('');
  const [accepted, setAccepted] = useState(false);
  const [sending, setSending] = useState(false);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const digits = normalizePhone(phone);
    if (!digits) {
      toast.error('Confira o WhatsApp. Ele precisa do DDD, como (61) 98888-7777.');
      return;
    }
    setSending(true);
    const res = await fetch('/api/contatos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        acao: 'pedir',
        personalId: personal.id,
        nome: name,
        whatsapp: digits,
        regiao: regionId,
        objetivo: goal || null,
        mensagem: message,
      }),
    }).catch(() => null);
    setSending(false);
    if (!res?.ok) {
      const body = await res?.json().catch(() => null);
      toast.error(ERRORS[body?.error] ?? 'Não foi possível enviar. Tente de novo.');
      return;
    }
    toast.success(`Pedido enviado! ${personal.name} vai chamar você no WhatsApp.`);
    setOpen(false);
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="accent" className="h-11 w-full">
          <MessageCircle /> Pedir contato
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Pedir contato</DialogTitle>
          <DialogDescription>{personal.name} recebe seu pedido e chama você no WhatsApp para combinar.</DialogDescription>
        </DialogHeader>
        <form onSubmit={send} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="contact-name">Seu nome</Label>
            <Input id="contact-name" required minLength={2} maxLength={60} autoComplete="name" className="h-11" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="contact-phone">Seu WhatsApp</Label>
            <Input
              id="contact-phone"
              required
              type="tel"
              autoComplete="tel-national"
              placeholder="(61) 98888-7777"
              className="h-11"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="contact-goal">O que você quer (opcional)</Label>
            <select
              id="contact-goal"
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              className="h-11 w-full rounded-[0.875rem] border border-input bg-background px-3 text-base sm:text-sm"
            >
              <option value="">Prefiro contar na conversa</option>
              {Object.entries(CONTACT_GOALS).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="contact-message">Recado (opcional)</Label>
            <textarea
              id="contact-message"
              maxLength={300}
              rows={2}
              placeholder="Ex.: posso treinar cedo, três vezes por semana."
              className="w-full rounded-[0.875rem] border border-input bg-background/40 p-3 text-base sm:text-sm"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
          </div>
          <label className="flex items-start gap-3 text-sm text-muted-foreground">
            <input
              type="checkbox"
              required
              checked={accepted}
              onChange={(e) => setAccepted(e.target.checked)}
              className="mt-0.5 h-5 w-5 shrink-0 accent-accent"
            />
            <span>
              Tenho 18 anos ou mais e concordo em mostrar estes dados a {personal.name}. Ninguém mais vê, e posso cancelar o pedido
              quando quiser.
            </span>
          </label>
          <Button type="submit" variant="accent" size="lg" className="w-full" disabled={sending}>
            {sending && <Loader2 className="h-4 w-4 animate-spin" />} Enviar pedido
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
