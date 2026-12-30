import type { Metadata } from 'next';
import { Bell, Crown, Repeat, UserPlus } from 'lucide-react';
import { LinkList } from '@/components/link-list';
import { AccountCard } from '@/components/nav/account-card';
import { AppSettings } from '@/components/nav/app-settings';
import { PageHeader } from '@/components/nav/page-header';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Mais | TreinaPro' };

export default async function AlunoMaisPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: profile } = await supabase.from('profiles').select('full_name, email, avatar_url, personal_id').eq('id', user!.id).single();
  const solo = !profile?.personal_id;

  return (
    <div className="space-y-6">
      <PageHeader title="Mais" />
      <AccountCard href="/aluno/conta" name={profile?.full_name ?? 'Minha conta'} avatar={profile?.avatar_url ?? null} text="Foto, nome e sua conta" />
      <LinkList
        title="Para você"
        items={[
          ...(solo
            ? [{ href: '/aluno/rotina', icon: <Repeat />, title: 'Trocar de treino', text: 'Prontos, montados por você ou de outro app' }]
            : []),
          { href: '/aluno/grupos', icon: <UserPlus />, title: 'Treinar com amigos', text: 'Grupos da academia, do trabalho ou da família' },
          { href: '/aluno/conta#avisos', icon: <Bell />, title: 'Avisos e lembretes', text: 'Escolha o que chega no celular' },
          { href: '/aluno/planos', icon: <Crown />, title: 'Planos', text: 'Quem treina não paga. Veja os de personal' },
        ]}
      />
      <AppSettings sound />
    </div>
  );
}
