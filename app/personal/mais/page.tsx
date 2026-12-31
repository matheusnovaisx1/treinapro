import type { Metadata } from 'next';
import { Bell, ClipboardList, Crown, Dumbbell, LayoutTemplate, Medal, Palette, Swords, UserSearch, Wallet } from 'lucide-react';
import { feesToSolve } from '@/components/fee-home-card';
import { LinkList } from '@/components/link-list';
import { AccountCard } from '@/components/nav/account-card';
import { AppSettings } from '@/components/nav/app-settings';
import { PageHeader } from '@/components/nav/page-header';
import { getPlanTier } from '@/lib/plans';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Perfil | TreinaPro' };

export default async function PersonalMaisPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const [{ data: profile }, { data: fees }, { data: listing }] = await Promise.all([
    supabase.from('profiles').select('full_name, avatar_url, plan').eq('id', user!.id).single(),
    supabase.rpc('fee_overview'),
    supabase.from('personal_listings').select('profile_id').eq('profile_id', user!.id).maybeSingle(),
  ]);
  const toSolve = feesToSolve(fees?.[0]);
  const tier = getPlanTier(profile?.plan ?? 'free');

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title="Perfil" />
      <AccountCard href="/personal/configuracoes" name={profile?.full_name ?? 'Minha conta'} avatar={profile?.avatar_url ?? null} text="Nome, avisos e sua conta" />
      <LinkList
        title="Seu trabalho"
        items={[
          {
            href: '/personal/mensalidades',
            icon: <Wallet />,
            title: 'Mensalidades',
            text: toSolve ?? 'Quem pagou e quem falta pagar',
            alert: !!toSolve,
          },
          { href: '/personal/templates', icon: <LayoutTemplate />, title: 'Modelos de treino', text: 'Monte uma vez e use com vários alunos' },
          { href: '/personal/exercicios', icon: <Dumbbell />, title: 'Exercícios', text: 'Veja como fazer e cadastre os seus' },
          { href: '/personal/anamneses', icon: <ClipboardList />, title: 'Anamneses', text: 'Perguntas sobre a saúde do aluno' },
        ]}
      />
      <LinkList
        title="Sua turma"
        items={[
          { href: '/personal/desafios', icon: <Swords />, title: 'Desafios', text: 'Uma disputa entre seus alunos' },
          { href: '/personal/rank', icon: <Medal />, title: 'Rank dos personais', text: 'A posição da sua turma no DF' },
          { href: '/personal/novos-alunos', icon: <UserSearch />, title: 'Receber novos alunos', text: listing ? 'Você está na busca' : 'Apareça para quem procura personal' },
        ]}
      />
      <LinkList
        title="Sua conta"
        items={[
          { href: '/personal/configuracoes/plano', icon: <Crown />, title: 'Planos', text: `Você está no ${tier.name}` },
          { href: '/personal/configuracoes/marca', icon: <Palette />, title: 'Marca e página pública', text: 'Sua logo, sua cor e seu link' },
          { href: '/personal/configuracoes#avisos', icon: <Bell />, title: 'Avisos', text: 'Escolha o que chega no celular' },
        ]}
      />
      <AppSettings updatesHref="/personal/atualizacoes" />
    </div>
  );
}
