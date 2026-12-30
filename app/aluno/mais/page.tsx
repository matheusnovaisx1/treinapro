import type { Metadata } from 'next';
import Link from 'next/link';
import { formatPoints, season, seasonLabel } from '@/lib/rank';
import { Bell, Crown, Medal, Repeat, Trophy, UserPlus } from 'lucide-react';
import { LinkList } from '@/components/link-list';
import { AccountCard } from '@/components/nav/account-card';
import { AppSettings } from '@/components/nav/app-settings';
import { PageHeader } from '@/components/nav/page-header';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Perfil | TreinaPro' };

export default async function AlunoMaisPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const current = season();
  const [{ data: profile }, score, medals] = await Promise.all([
    supabase.from('profiles').select('full_name, avatar_url, personal_id').eq('id', user!.id).single(),
    supabase.rpc('rank_board_rows', { p_season: current }).eq('is_me', true).select('points').maybeSingle(),
    supabase.from('rank_medals').select('id', { count: 'exact', head: true }).eq('profile_id', user!.id),
  ]);
  const solo = !profile?.personal_id;

  return (
    <div className="space-y-6">
      <PageHeader title="Perfil" />
      <AccountCard href="/aluno/conta" name={profile?.full_name ?? 'Minha conta'} avatar={profile?.avatar_url ?? null} text="Foto, nome e sua conta" />
      <section aria-label="Resumo do rank" className="grid grid-cols-2 gap-3">
        <Link href="/aluno/rank" className="tp-tap rounded-3xl bg-card p-4 hover:bg-secondary">
          <span className="flex items-center gap-2 text-sm font-bold"><Trophy className="h-5 w-5 text-accent" /> Pontos</span>
          <strong className="mt-2 block font-display text-2xl tabular-nums">{score.error ? '—' : formatPoints(score.data?.points ?? 0)}</strong>
          <span className="text-xs text-muted-foreground">{score.error ? 'Indisponível' : seasonLabel(current)}</span>
        </Link>
        <Link href="/aluno/conta/medalhas" className="tp-tap rounded-3xl bg-card p-4 hover:bg-secondary">
          <span className="flex items-center gap-2 text-sm font-bold"><Medal className="h-5 w-5 text-gold" /> Medalhas</span>
          <strong className="mt-2 block font-display text-2xl tabular-nums">{medals.count ?? '—'}</strong>
          <span className="text-xs text-muted-foreground">{medals.error ? 'Indisponível' : 'Ver conquistas'}</span>
        </Link>
      </section>
      <LinkList
        title="Para você"
        items={[
          ...(solo
            ? [{ href: '/aluno/rotina', icon: <Repeat />, title: 'Trocar de treino', text: 'Prontos, montados por você ou de outro app' }]
            : []),
          { href: '/aluno/amigos', icon: <UserPlus />, title: 'Amigos', text: 'Busque pelo apelido e veja os pontos de cada um' },
          { href: '/aluno/conta#avisos', icon: <Bell />, title: 'Avisos e lembretes', text: 'Escolha o que chega no celular' },
          { href: '/aluno/planos', icon: <Crown />, title: 'Planos', text: 'Quem treina não paga. Veja os de personal' },
        ]}
      />
      <AppSettings sound />
    </div>
  );
}
