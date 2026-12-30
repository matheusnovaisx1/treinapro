'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { Loader2, MailCheck } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { authErrorMessage } from '@/lib/auth-errors';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';

function RecoverForm() {
  const supabase = createClient();
  const expired = useSearchParams().get('erro') === 'link';
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/api/auth/callback?next=/nova-senha`,
    });
    setLoading(false);
    if (error) {
      toast.error('Não foi possível enviar o link', { description: authErrorMessage(error.message) });
      return;
    }
    setSent(true);
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-sm">
        <CardHeader className="items-center text-center">
          <CardTitle>{sent ? 'Confira seu e-mail' : 'Recuperar senha'}</CardTitle>
          <CardDescription>
            {sent
              ? `Se ${email.trim()} tiver uma conta, o link para criar uma nova senha chega em instantes. Olhe também o spam.`
              : 'Digite o e-mail da sua conta e enviamos um link para criar uma nova senha.'}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {sent ? (
            <>
              <MailCheck className="mx-auto h-12 w-12 text-success" />
              <p className="text-center text-xs text-muted-foreground">Abra o link neste mesmo aparelho e navegador.</p>
            </>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {expired && (
                <p className="rounded-2xl bg-destructive/10 p-3 text-sm">Esse link expirou ou já foi usado. Peça um novo abaixo.</p>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="email">E-mail</Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  placeholder="voce@exemplo.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <Button type="submit" variant="accent" className="w-full" disabled={loading}>
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                Enviar link
              </Button>
            </form>
          )}
          <Button variant="ghost" className="w-full" asChild>
            <Link href="/login">Voltar para o login</Link>
          </Button>
        </CardContent>
      </Card>
    </main>
  );
}

export default function RecuperarSenhaPage() {
  return (
    <Suspense fallback={null}>
      <RecoverForm />
    </Suspense>
  );
}
