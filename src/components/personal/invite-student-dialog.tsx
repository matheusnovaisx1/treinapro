'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { UserPlus, Loader2, Copy, Check, MessageCircle, RefreshCw } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { UpgradeModal } from '@/components/personal/upgrade-modal';
import type { PlanId } from '@/lib/plans';

// O link é o mesmo para todos os alunos e já vem pronto ao abrir.
export function InviteStudentDialog({ currentPlan = 'free', paidOpen }: { currentPlan?: PlanId; paidOpen: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [inviteUrl, setInviteUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [confirming, setConfirming] = useState(false);

  async function load(trocar = false) {
    setState('loading');
    setConfirming(false);
    const res = await fetch('/api/invites', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(trocar ? { trocar: true } : {}),
    }).catch(() => null);

    if (res?.status === 402) {
      setOpen(false);
      setUpgradeOpen(true);
      return;
    }
    const body = await res?.json().catch(() => null);
    if (!res?.ok || !body?.inviteUrl) {
      setState('error');
      return;
    }
    setInviteUrl(body.inviteUrl);
    setState('ready');
    if (trocar) toast.success('Link novo pronto. O anterior não funciona mais.');
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(inviteUrl);
    } catch {
      toast.error('Não foi possível copiar. Segure o link para copiar.');
      return;
    }
    setCopied(true);
    toast.success('Link copiado!');
    setTimeout(() => setCopied(false), 2000);
  }

  function handleOpenChange(v: boolean) {
    setOpen(v);
    if (v) load();
    else router.refresh();
  }

  const message = `Oi! Crie sua conta no TreinaPro para receber seus treinos: ${inviteUrl}`;

  return (
    <>
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogTrigger asChild>
          <Button variant="accent">
            <UserPlus className="h-4 w-4" /> Convidar aluno
          </Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Convidar alunos</DialogTitle>
            <DialogDescription>
              Este link serve para todos os seus alunos. Quem abrir cria a conta e já entra na sua lista.
            </DialogDescription>
          </DialogHeader>

          {state === 'loading' && (
            <p className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" /> Preparando seu link…
            </p>
          )}

          {state === 'error' && (
            <div className="space-y-3 py-6 text-center">
              <p className="text-sm text-muted-foreground">Não foi possível abrir seu link. Verifique sua internet.</p>
              <Button variant="accent" onClick={() => load()}>
                Tentar de novo
              </Button>
            </div>
          )}

          {state === 'ready' && (
            <div className="flex min-w-0 flex-col gap-3">
              <p className="select-all break-all rounded-xl bg-muted px-4 py-3 text-sm">{inviteUrl}</p>
              <Button variant="accent" size="lg" asChild>
                <a href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer">
                  <MessageCircle className="h-5 w-5" /> Enviar pelo WhatsApp
                </a>
              </Button>
              <Button variant="outline" onClick={handleCopy}>
                {copied ? <Check className="h-4 w-4 text-success" /> : <Copy className="h-4 w-4" />} Copiar link
              </Button>
              {confirming ? (
                <div className="space-y-3 rounded-xl border p-4 text-sm">
                  <p>O link atual para de funcionar. Quem já entrou continua com você.</p>
                  <div className="flex gap-2">
                    <Button size="sm" variant="destructive" onClick={() => load(true)}>
                      Trocar link
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>
                      Voltar
                    </Button>
                  </div>
                </div>
              ) : (
                <Button variant="ghost" size="sm" onClick={() => setConfirming(true)}>
                  <RefreshCw className="h-4 w-4" /> O link caiu em mãos erradas? Trocar
                </Button>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <UpgradeModal open={upgradeOpen} onOpenChange={setUpgradeOpen} currentPlan={currentPlan} paidOpen={paidOpen} />
    </>
  );
}
