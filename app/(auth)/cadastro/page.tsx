'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { ArrowLeft, ArrowRight, ClipboardList, Dumbbell, Loader2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { authErrorMessage } from '@/lib/auth-errors';
import { createOwnProfile, firstScreen, inviterCode } from '@/lib/create-profile';
import type { UserRole } from '@/lib/supabase/database.types';
import { signupPersonalSchema, type SignupPersonalInput } from '@/lib/validations/auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { LegalLinks } from '@/components/legal/legal-links';
import { UsagePing } from '@/components/usage-ping';
import { DumbbellMascot } from '@/components/ui/mascot';

const ACCOUNT_TYPES = [
  { role: 'aluno', icon: Dumbbell, title: 'Quero treinar', text: 'Escolha um treino pronto e acompanhe sua evolução.' },
  { role: 'personal', icon: ClipboardList, title: 'Sou personal trainer', text: 'Monte treinos e acompanhe seus alunos.' },
] as const;

function SignupForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  // Entrou com o Google (ou confirmou o e-mail) e só falta escolher o tipo de conta.
  const completing = searchParams.get('completar') === '1';
  const requested = searchParams.get('tipo');
  const [role, setRole] = useState<UserRole | null>(
    !completing && (requested === 'aluno' || requested === 'personal') ? requested : null
  );
  const [loading, setLoading] = useState(false);
  const supabase = createClient();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SignupPersonalInput>({ resolver: zodResolver(signupPersonalSchema) });

  async function chooseRole(chosen: UserRole) {
    if (!completing) {
      setRole(chosen);
      return;
    }
    setLoading(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      toast.error('Entre de novo para continuar');
      router.push('/login');
      return;
    }
    const { error } = await createOwnProfile(supabase, user, chosen);
    if (error) {
      toast.error('Não foi possível preparar sua conta', { description: error.message });
      setLoading(false);
      return;
    }
    router.push(firstScreen(chosen, document.cookie));
    router.refresh();
  }

  async function onSubmit(values: SignupPersonalInput) {
    if (!role) return;
    setLoading(true);

    const { data, error } = await supabase.auth.signUp({
      email: values.email,
      password: values.password,
      options: { data: { full_name: values.fullName, role, indicacao: inviterCode(document.cookie) } },
    });

    if (error || !data.user) {
      toast.error('Não foi possível criar a conta', { description: authErrorMessage(error?.message) });
      setLoading(false);
      return;
    }

    if (!data.session) {
      // Confirmação de e-mail está ativa no projeto Supabase: o perfil só pode
      // ser criado depois que a sessão existir (RLS exige auth.uid() = id).
      toast.success('Quase lá! Confirme seu e-mail para ativar a conta.', {
        description: 'Enviamos um link de confirmação para ' + values.email,
      });
      setLoading(false);
      router.push('/login');
      return;
    }

    const { error: profileError } = await createOwnProfile(supabase, data.user, role, values.fullName);

    if (profileError) {
      toast.error('Conta criada, mas houve um erro ao configurar o perfil', { description: profileError.message });
      setLoading(false);
      return;
    }

    toast.success('Conta criada! Bem-vindo(a).');
    router.push(firstScreen(role, document.cookie));
    router.refresh();
  }

  if (!role) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background p-4">
        <Card className="w-full max-w-sm">
          <CardHeader className="items-center text-center">
            <DumbbellMascot size={72} />
            <CardTitle className="mt-2">Como você vai usar o TreinaPro?</CardTitle>
            <CardDescription>É grátis para começar, sem cartão de crédito</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {ACCOUNT_TYPES.map(({ role: type, icon: Icon, title, text }) => (
              <button
                key={type}
                type="button"
                disabled={loading}
                onClick={() => chooseRole(type)}
                className="tp-tap flex w-full items-center gap-3 rounded-2xl bg-foreground/[0.07] p-4 text-left transition-colors hover:bg-foreground/10 disabled:opacity-50"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent/10 text-accent">
                  <Icon className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{title}</span>
                  <span className="block text-sm text-muted-foreground">{text}</span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
              </button>
            ))}
            {!completing && (
              <p className="pt-3 text-center text-sm text-muted-foreground">
                Já tem conta?{' '}
                <Link href="/login" className="font-medium text-accent hover:underline">
                  Entrar
                </Link>
              </p>
            )}
          </CardContent>
        </Card>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-sm">
        <CardHeader className="items-center text-center">
          <DumbbellMascot size={72} />
          <CardTitle className="mt-2">{role === 'personal' ? 'Criar conta de personal' : 'Criar conta para treinar'}</CardTitle>
          <CardDescription>
            {role === 'personal' ? 'Grátis para o primeiro aluno, sem cartão de crédito' : 'Grátis, sem cartão de crédito'}
          </CardDescription>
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
              Criar conta
            </Button>
          </form>

          <Button variant="ghost" className="mt-3 w-full" onClick={() => setRole(null)} disabled={loading}>
            <ArrowLeft className="h-4 w-4" /> Trocar tipo de conta
          </Button>

          <p className="mt-3 text-center text-sm text-muted-foreground">
            Já tem conta?{' '}
            <Link href="/login" className="font-medium text-accent hover:underline">
              Entrar
            </Link>
          </p>
          <LegalLinks className="mt-4 justify-center" />
        </CardContent>
      </Card>
    </main>
  );
}

export default function CadastroPage() {
  return (
    <Suspense fallback={null}>
      <UsagePing page="cadastro" />
      <SignupForm />
    </Suspense>
  );
}
