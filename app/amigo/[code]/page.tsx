import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { RememberFriendCode } from '@/components/rank/remember-friend-code';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DumbbellMascot } from '@/components/ui/mascot';
import { isFriendCode, REFERRAL_DAYS } from '@/lib/rank';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = {
  title: 'Você foi desafiado no rank do DF',
  description: 'Treine, some pontos e veja quem fica na frente. É de graça.',
  robots: { index: false },
};

// Porta de entrada do link de amigo. Não diz de quem é o link a quem não entrou.
export default async function FriendLinkPage(props: { params: Promise<{ code: string }> }) {
  const params = await props.params;
  if (!isFriendCode(params.code)) notFound();

  const {
    data: { user },
  } = await createClient().auth.getUser();
  if (user) redirect(`/aluno/rank?aba=amigos&amigo=${params.code}`);

  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-4">
      <RememberFriendCode code={params.code} />
      <Card className="w-full max-w-sm">
        <CardHeader className="items-center text-center">
          <DumbbellMascot size={84} />
          <CardTitle className="mt-2 text-2xl">Desafio aceito?</CardTitle>
          <CardDescription>
            Um amigo chamou você para o rank de treinos do DF. Seus treinos viram pontos e vocês veem quem fica na frente.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Button asChild size="lg" variant="accent" className="w-full">
            <Link href="/cadastro?tipo=aluno">Criar conta grátis</Link>
          </Button>
          <Button asChild size="lg" variant="outline" className="w-full">
            <Link href="/login?redirectTo=/aluno/rank">Já tenho conta</Link>
          </Button>
          <p className="text-center text-xs text-muted-foreground">
            Depois de entrar, abra a aba Rank. O convite fica guardado neste aparelho por 30 dias.
          </p>
          <p className="text-center text-xs text-muted-foreground">
            Conta nova? Quem convidou você ganha uma medalha quando você treinar em {REFERRAL_DAYS} dias.
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
