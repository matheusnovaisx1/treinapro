import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { RememberFriendCode } from '@/components/rank/remember-friend-code';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DumbbellMascot } from '@/components/ui/mascot';
import { GROUP_COOKIE } from '@/lib/groups';
import { isFriendCode } from '@/lib/rank';
import { createClient } from '@/lib/supabase/server';

const title = 'Você foi chamado para um grupo de treino';
const description = 'Treinem juntos, batam a meta da semana e vejam quem fica na frente. É de graça.';

export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description },
  robots: { index: false },
};

// Porta de entrada do convite de grupo. Não diz nada do grupo a quem não entrou.
export default async function GroupLinkPage(props: { params: Promise<{ code: string }> }) {
  const { code } = await props.params;
  if (!isFriendCode(code)) notFound();

  const {
    data: { user },
  } = await createClient().auth.getUser();
  if (user) redirect(`/aluno/grupos?convite=${code}`);

  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-4">
      <RememberFriendCode code={code} cookie={GROUP_COOKIE} />
      <Card className="w-full max-w-sm">
        <CardHeader className="items-center text-center">
          <DumbbellMascot size={84} />
          <CardTitle className="mt-2 text-2xl">Tem um grupo esperando você</CardTitle>
          <CardDescription>
            Chamaram você para treinar em grupo. Vocês têm uma meta por semana e um rank só de vocês.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Button asChild size="lg" variant="accent" className="w-full">
            <Link href="/cadastro?tipo=aluno">Criar conta grátis</Link>
          </Button>
          <Button asChild size="lg" variant="outline" className="w-full">
            <Link href={`/login?redirectTo=${encodeURIComponent(`/aluno/grupos?convite=${code}`)}`}>Já tenho conta</Link>
          </Button>
          <p className="text-center text-xs text-muted-foreground">
            O convite fica guardado neste aparelho por 30 dias e aparece na tela inicial depois que você entrar.
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
