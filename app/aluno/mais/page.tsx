import type { Metadata } from 'next';
import Link from 'next/link';
import { formatPoints, season, seasonLabel } from '@/lib/rank';
import { Bell, Crown, Medal, Repeat, Settings, Trophy } from 'lucide-react';
import { LinkList } from '@/components/link-list';
import { AccountCard } from '@/components/nav/account-card';
import { PageHeader } from '@/components/nav/page-header';
import { ReferralCard } from '@/components/rank/referral-card';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Perfil | TreinaPro' };

export default async function AlunoMaisPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const current = season();
  const [{ data: profile }, score, medals, friends, { data: participant, error: participantError }] = await Promise.all([
    supabase.from('profiles').select('full_name, avatar_url, personal_id').eq('id', user!.id).single(),
    supabase.rpc('rank_board_rows', { p_season: current }).eq('is_me', true).select('points').maybeSingle(),
    supabase.from('rank_medals').select('id', { count: 'exact', head: true }).eq('profile_id', user!.id),
    supabase.rpc('rank_friends'),
    supabase.from('rank_participants').select('profile_id').eq('profile_id', user!.id).maybeSingle(),
  ]);
  const solo = !profile?.personal_id;
  const friendsCount = friends.error || !participant ? undefined : (friends.data ?? []).filter(friend => friend.status === 'amigos').length;
  let referralCode: string | null = null;
  let referrals: { waiting: number; trained: number } | null = null;
  let hasReferralMedal = false;
  if (participant) {
    const [{ data: code }, { data: referralStatus }, { data: referralMedal }] = await Promise.all([
      supabase.rpc('rank_friend_code', {}),
      supabase.rpc('referral_mine').maybeSingle(),
      supabase.from('rank_medals').select('id').eq('profile_id', user!.id).eq('kind', 'indicacao').eq('season', current).maybeSingle(),
    ]);
    referralCode = code;
    referrals = referralStatus;
    hasReferralMedal = !!referralMedal;
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Perfil">
        <Link
          href="/aluno/configuracoes"
          aria-label="Configurações"
          className="tp-tap flex h-11 w-11 items-center justify-center rounded-full bg-card hover:bg-secondary"
        >
          <Settings className="h-5 w-5" />
        </Link>
      </PageHeader>
      <AccountCard href="/aluno/conta" name={profile?.full_name ?? 'Minha conta'} avatar={profile?.avatar_url ?? null} text="Foto e nome do perfil" friendsCount={friendsCount} />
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
          { href: '/aluno/configuracoes#avisos', icon: <Bell />, title: 'Avisos e lembretes', text: 'Escolha o que chega no celular' },
          { href: '/aluno/planos', icon: <Crown />, title: 'Planos', text: 'Veja o que está incluído para treinar' },
        ]}
      />
      {/* Quem está fora do rank ainda não tem link; se foi a leitura que falhou, o card não aparece. */}
      {((!participant && !participantError) || (referralCode && referrals)) && (
        <ReferralCard code={referralCode} referrals={referrals ?? { waiting: 0, trained: 0 }} season={current} hasMedal={hasReferralMedal} />
      )}

    </div>
  );
}
