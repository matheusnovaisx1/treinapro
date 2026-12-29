import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DeleteAccountCard } from '@/components/personal/delete-account-card';
import { RevokeHealthConsent } from '@/components/aluno/revoke-health-consent';
import { SignOutButton } from '@/components/sign-out-button';
import { hasConsent } from '@/lib/consents';

export default async function AlunoContaPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profile } = await supabase.from('profiles').select('full_name, email').eq('id', user!.id).single();
  const healthConsent = await hasConsent(supabase, user!.id, 'dados_saude');

  return (
    <div className="mx-auto max-w-md space-y-6">
      <h1 className="font-display text-2xl font-bold">Minha conta</h1>

      <Card>
        <CardContent className="flex items-center justify-between gap-3 p-5 text-sm">
          <div className="min-w-0">
            <p className="font-medium">{profile?.full_name}</p>
            <p className="truncate text-muted-foreground">{profile?.email}</p>
          </div>
          <SignOutButton />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Privacidade</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-muted-foreground">
          {healthConsent ? (
            <>
              <p>
                Você autorizou o uso dos seus dados de saúde, medidas e fotos. Se retirar a autorização, não poderá
                enviar novas anamneses e avaliações. O que já foi enviado continua guardado até você pedir a exclusão.
              </p>
              <RevokeHealthConsent />
            </>
          ) : (
            <p>O uso dos seus dados de saúde não está autorizado. Vamos pedir quando seu personal solicitar algo.</p>
          )}
          <p>
            <Link href="/privacidade" className="underline">
              Política de Privacidade
            </Link>{' '}
            ·{' '}
            <Link href="/termos" className="underline">
              Termos de Uso
            </Link>
          </p>
        </CardContent>
      </Card>

      <DeleteAccountCard email={profile?.email ?? user!.email ?? ''} role="aluno" />
    </div>
  );
}
