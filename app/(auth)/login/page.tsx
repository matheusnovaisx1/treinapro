'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { authErrorMessage } from '@/lib/auth-errors';
import { createOwnProfile, firstScreen } from '@/lib/create-profile';
import { safePath } from '@/lib/safe-path';
import { loginSchema, type LoginInput } from '@/lib/validations/auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { DumbbellMascot } from '@/components/ui/mascot';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTo = safePath(searchParams.get('redirectTo'));
  const inviteUrl = redirectTo?.startsWith('/convite/') ? redirectTo : null;
  const [loading, setLoading] = useState(false);
  const supabase = createClient();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginInput>({ resolver: zodResolver(loginSchema) });

  async function onSubmit(values: LoginInput) {
    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword(values);

      if (error) {
        toast.error('Não foi possível entrar', { description: authErrorMessage(error.message) });
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', data.user.id)
        .maybeSingle();

      if (profileError) {
        toast.error('Erro ao carregar seu perfil', { description: profileError.message });
        return;
      }

      if (!profile) {
        // Conta confirmada por e-mail depois do cadastro: o perfil ainda não
        // havia sido criado (só é possível criar com uma sessão ativa). Criamos
        // agora, usando os metadados salvos no momento do signUp.
        const role = (data.user.user_metadata as { role?: 'personal' | 'aluno' }).role;
        if (!role && inviteUrl) {
          router.push(inviteUrl);
          return;
        }
        if (!role) {
          router.push('/cadastro?completar=1');
          return;
        }
        const { error: createError } = await createOwnProfile(supabase, data.user, role);
        if (createError) {
          toast.error('Não foi possível preparar sua conta', { description: createError.message });
          return;
        }
        router.push(inviteUrl ?? firstScreen(role, document.cookie));
        router.refresh();
        return;
      }

      const destination = redirectTo ?? (profile?.role === 'personal' ? '/personal/dashboard' : '/aluno/dashboard');
      router.push(destination);
      router.refresh();
    } catch (err) {
      toast.error('Algo deu errado ao entrar', { description: err instanceof Error ? err.message : 'Tente novamente.' });
    } finally {
      setLoading(false);
    }
  }

  async function signInWithGoogle() {
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/api/auth/callback${inviteUrl ? `?next=${encodeURIComponent(inviteUrl)}` : ''}` },
    });
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-sm">
        <CardHeader className="items-center text-center">
          <DumbbellMascot size={72} />
          <CardTitle className="mt-2">Entrar</CardTitle>
          <CardDescription>Bom te ver de novo! Bora treinar?</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            {searchParams.get('erro') === 'link' && (
              <p className="rounded-2xl bg-destructive/10 p-3 text-sm">Não deu para entrar por esse link. Tente de novo por aqui.</p>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="email">E-mail</Label>
              <Input id="email" type="email" autoComplete="email" placeholder="voce@exemplo.com" {...register('email')} />
              {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Senha</Label>
                <Link href="/recuperar-senha" className="text-xs font-medium text-accent hover:underline">
                  Esqueci a senha
                </Link>
              </div>
              <Input id="password" type="password" autoComplete="current-password" placeholder="••••••••" {...register('password')} />
              {errors.password && <p className="text-xs text-destructive">{errors.password.message}</p>}
            </div>
            <Button type="submit" variant="accent" className="w-full" disabled={loading}>
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Entrar
            </Button>
          </form>

          <div className="my-4 flex items-center gap-3 text-xs text-muted-foreground">
            <div className="h-px flex-1 bg-border" /> ou <div className="h-px flex-1 bg-border" />
          </div>

          <Button variant="outline" className="w-full" onClick={signInWithGoogle}>
            Continuar com Google
          </Button>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            Ainda não tem conta?{' '}
            <Link href="/cadastro" className="font-medium text-accent hover:underline">
              Criar conta grátis
            </Link>
          </p>
          <p className="mt-1 text-center text-xs text-muted-foreground">
            Seu personal mandou um convite? Crie a conta pelo link que você recebeu.
          </p>
        </CardContent>
      </Card>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}
