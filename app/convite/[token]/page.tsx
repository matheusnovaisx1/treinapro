'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Loader2, AlertTriangle } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { authErrorMessage } from '@/lib/auth-errors';
import { acceptInviteSchema, type AcceptInviteInput } from '@/lib/validations/auth';
import { Button } from '@/components/ui/button';
import { LoadingAnimation } from '@/components/ui/loading-animation';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { DumbbellMascot } from '@/components/ui/mascot';
import { InviteExistingAccount } from '@/components/invite-existing-account';
import type { InviteViewer } from '@/lib/invite-viewer';

type InviteState = 'loading' | 'valid' | 'invalid' | 'full';

export default function ConviteTokenPage() {
  const params = useParams<{ token: string }>();
  const router = useRouter();
  const supabase = createClient();

  const [state, setState] = useState<InviteState>('loading');
  const [personalName, setPersonalName] = useState<string | null>(null);
  const [viewer, setViewer] = useState<InviteViewer>('visitante');
  const [loading, setLoading] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<AcceptInviteInput>({ resolver: zodResolver(acceptInviteSchema) });

  useEffect(() => {
    async function loadInvite() {
      const res = await fetch(`/api/invites/${params.token}`);
      const body = await res.json();

      if (!body.valid) {
        setState('invalid');
        return;
      }

      setPersonalName(body.personalName ?? null);
      if (body.full && body.viewer !== 'ja-aluno') {
        setState('full');
        return;
      }
      setViewer(body.viewer);
      if (body.email) setValue('email', body.email);
      setState('valid');
    }
    loadInvite();
  }, [params.token, setValue]);

  async function onSubmit(values: AcceptInviteInput) {
    setLoading(true);

    const { data, error } = await supabase.auth.signUp({
      email: values.email,
      password: values.password,
      options: { data: { full_name: values.fullName, role: 'aluno' } },
    });

    if (error || !data.user) {
      toast.error('Não foi possível criar a conta', { description: authErrorMessage(error?.message) });
      setLoading(false);
      return;
    }

    const res = await fetch('/api/invites/accept', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: params.token, userId: data.user.id, fullName: values.fullName, email: values.email, phone: values.phone }),
    });

    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      toast.error('Não foi possível vincular sua conta', {
        description: body.error === 'PLAN_LIMIT_REACHED' ? 'Este personal atingiu o limite do plano gratuito.' : 'Entre com a conta que você acabou de criar e abra este convite de novo.',
      });
      setLoading(false);
      return;
    }

    if (!data.session) {
      toast.success('Quase lá! Confirme seu e-mail para acessar sua conta.', {
        description: 'Enviamos um link de confirmação para ' + values.email,
      });
      setLoading(false);
      router.push('/login');
      return;
    }

    toast.success('Conta criada! Bem-vindo(a).');
    router.push('/aluno/dashboard');
    router.refresh();
  }

  if (state === 'loading') {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <LoadingAnimation label="Abrindo seu convite…" />
      </main>
    );
  }

  if (state === 'invalid') {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background p-4">
        <Card className="w-full max-w-sm">
          <CardContent className="flex flex-col items-center gap-3 p-8 text-center">
            <AlertTriangle className="h-8 w-8 text-destructive" />
            <CardTitle>Convite inválido ou expirado</CardTitle>
            <CardDescription>Peça ao seu personal trainer para gerar um novo link de convite.</CardDescription>
          </CardContent>
        </Card>
      </main>
    );
  }

  if (state === 'full') {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background p-4">
        <Card className="w-full max-w-sm">
          <CardContent className="flex flex-col items-center gap-3 p-8 text-center">
            <DumbbellMascot size={80} />
            <CardTitle>As vagas acabaram por enquanto</CardTitle>
            <CardDescription>
              {personalName ?? 'Seu personal'} já usa todas as vagas do plano. Avise e abra este link de novo quando houver
              vaga. O convite continua valendo.
            </CardDescription>
            <Button variant="outline" className="mt-2 w-full" asChild>
              <Link href="/cadastro?tipo=aluno">Treinar sem personal por enquanto</Link>
            </Button>
          </CardContent>
        </Card>
      </main>
    );
  }

  if (viewer !== 'visitante') {
    return <InviteExistingAccount token={params.token} viewer={viewer} personalName={personalName} />;
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-sm">
        <CardHeader className="items-center text-center">
          <DumbbellMascot size={80} />
          <CardTitle className="mt-2">Você foi convidado{personalName ? ` por ${personalName}` : ''}</CardTitle>
          <CardDescription>Crie sua conta de aluno para começar a treinar</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="fullName">Nome completo</Label>
              <Input id="fullName" autoComplete="name" placeholder="Seu nome" {...register('fullName')} />
              {errors.fullName && <p className="text-xs text-destructive">{errors.fullName.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="email">E-mail</Label>
              <Input id="email" type="email" autoComplete="email" placeholder="voce@exemplo.com" {...register('email')} />
              {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="phone">WhatsApp (opcional)</Label>
              <Input id="phone" type="tel" placeholder="(11) 98888-7777" {...register('phone')} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password">Senha</Label>
              <Input id="password" type="password" autoComplete="new-password" placeholder="Mínimo de 6 caracteres" {...register('password')} />
              {errors.password && <p className="text-xs text-destructive">{errors.password.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="confirmPassword">Confirmar senha</Label>
              <Input id="confirmPassword" type="password" autoComplete="new-password" placeholder="••••••••" {...register('confirmPassword')} />
              {errors.confirmPassword && <p className="text-xs text-destructive">{errors.confirmPassword.message}</p>}
            </div>
            <Button type="submit" variant="accent" className="w-full" disabled={loading}>
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Criar minha conta
            </Button>
          </form>
          <p className="mt-6 text-center text-sm text-muted-foreground">
            Já usa o TreinaPro?{' '}
            <Link href={`/login?redirectTo=/convite/${params.token}`} className="font-bold text-accent hover:underline">
              Entrar com minha conta
            </Link>
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
