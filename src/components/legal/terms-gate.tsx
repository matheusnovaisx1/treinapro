import Link from 'next/link';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { SignOutButton } from '@/components/sign-out-button';
import { COMPANY } from '@/lib/legal';
import { ConsentForm } from './consent-form';

/** Tela mostrada no lugar do app enquanto a versão atual dos termos não for aceita. */
export function TermsGate() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Antes de continuar</CardTitle>
          <CardDescription>Leia e aceite os termos para usar o TreinaPro.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <ConsentForm
            kind="termos"
            submitLabel="Continuar"
            label={
              <>
                Tenho 18 anos ou mais, li e aceito os{' '}
                <Link href="/termos" target="_blank" className="underline">
                  Termos de Uso
                </Link>{' '}
                e estou ciente da{' '}
                <Link href="/privacidade" target="_blank" className="underline">
                  Política de Privacidade
                </Link>
                .
              </>
            }
          />
          <p className="text-sm text-muted-foreground">
            Não quer aceitar? Você pode sair ou pedir a exclusão da conta pelo e-mail {COMPANY.email}.
          </p>
          <SignOutButton />
        </CardContent>
      </Card>
    </main>
  );
}
