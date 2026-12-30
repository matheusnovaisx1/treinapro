'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Check, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { createClient } from '@/lib/supabase/client';
import type { InviteViewer } from '@/lib/invite-viewer';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DumbbellMascot } from '@/components/ui/mascot';

const ERRORS: Record<string, string> = {
  PLAN_LIMIT_REACHED: 'Este personal já está com todas as vagas do plano ocupadas. Avise a ele.',
  INVITE_INVALID: 'Este convite já foi usado ou venceu. Peça um novo ao seu personal.',
};

// Tela do convite para quem já está com a conta aberta.
export function InviteExistingAccount({
  token,
  viewer,
  personalName,
}: {
  token: string;
  viewer: Exclude<InviteViewer, 'visitante'>;
  personalName: string | null;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const name = personalName ?? 'seu personal';

  async function accept() {
    setLoading(true);
    const res = await fetch('/api/invites/link', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, trocar: viewer === 'outro-personal' }),
    }).catch(() => null);
    if (!res?.ok) {
      const body = await res?.json().catch(() => null);
      toast.error('Não foi possível aceitar o convite', {
        description: ERRORS[body?.error] ?? 'Verifique sua internet e tente de novo.',
      });
      setLoading(false);
      return;
    }
    toast.success(`Pronto! Agora você treina com ${name}.`);
    router.push('/aluno/dashboard');
    router.refresh();
  }

  async function switchAccount() {
    setLoading(true);
    await createClient().auth.signOut();
    window.location.reload();
  }

  const canAccept = viewer === 'livre' || viewer === 'outro-personal';
  const content = {
    livre: {
      title: `${personalName ?? 'Um personal'} quer treinar você`,
      text: 'Você continua com esta mesma conta.',
    },
    'ja-aluno': { title: `Você já treina com ${name}`, text: 'Está tudo certo, não precisa aceitar de novo.' },
    'outro-personal': {
      title: `Trocar para ${personalName ?? 'outro personal'}?`,
      text: 'Sua conta já tem um personal. Ao aceitar, o acompanhamento com ele termina.',
    },
    personal: {
      title: 'Este convite é para um aluno',
      text: 'Você está numa conta de personal. Envie o link ao aluno ou entre com outra conta.',
    },
  }[viewer];

  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-sm">
        <CardHeader className="items-center text-center">
          <DumbbellMascot size={88} />
          <CardTitle className="mt-2">{content.title}</CardTitle>
          <CardDescription>{content.text}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {canAccept && (
            <>
              <ul className="space-y-2.5 pb-2 text-sm">
                {[
                  'Seus treinos, histórico e conquistas continuam aqui.',
                  `${personalName ?? 'O personal'} vai ver seus treinos, cargas e histórico, e também anamneses, medidas e fotos que você já enviou.`,
                  viewer === 'livre'
                    ? 'Quem monta e muda seus treinos passa a ser o personal.'
                    : 'Seu personal atual deixa de ver seus dados e recebe um aviso.',
                ].map((line) => (
                  <li key={line} className="flex gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden /> {line}
                  </li>
                ))}
              </ul>
              <Button variant="accent" size="lg" className="w-full" onClick={accept} disabled={loading}>
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}{' '}
                {viewer === 'livre' ? 'Aceitar convite' : 'Trocar de personal'}
              </Button>
              <Button variant="ghost" className="w-full" asChild>
                <Link href="/aluno/dashboard">Agora não</Link>
              </Button>
            </>
          )}
          {!canAccept && (
            <Button variant="accent" className="w-full" asChild>
              <Link href={viewer === 'personal' ? '/personal/dashboard' : '/aluno/dashboard'}>Ir para o início</Link>
            </Button>
          )}
          {viewer !== 'ja-aluno' && (
            <Button variant="ghost" className="w-full" onClick={switchAccount} disabled={loading}>
              Entrar com outra conta
            </Button>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
