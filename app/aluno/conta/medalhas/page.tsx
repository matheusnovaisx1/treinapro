import { Trophy } from 'lucide-react';
import { LinkCard } from '@/components/link-card';
import { PageHeader } from '@/components/nav/page-header';
import { MedalGrid } from '@/components/rank/medal-grid';
import { season } from '@/lib/rank';
import { createClient } from '@/lib/supabase/server';

export default async function MedalhasPage() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const [participant, medals, score] = await Promise.all([
    supabase.from('rank_participants').select('display_name').eq('profile_id', user!.id).maybeSingle(),
    supabase.from('rank_medals').select('id, season, kind, place')
      .eq('profile_id', user!.id).order('season', { ascending: false }),
    supabase.rpc('rank_board_rows', { p_season: season(0) }).eq('is_me', true).select('manual, active_days').maybeSingle(),
  ]);
  if (participant.error) throw participant.error;
  if (medals.error) throw medals.error;
  const me = participant.data;
  const { data: friendCode } = me ? await supabase.rpc('rank_friend_code', {}) : { data: null };

  return (
    <div className="space-y-5">
      <PageHeader title="Minhas medalhas" back={{ href: '/aluno/conta', label: 'Minha conta' }} />
      {!me && (
        <LinkCard href="/aluno/rank" icon={<Trophy />} title="Entrar no rank"
          text="Participe do rank para conquistar medalhas todos os meses." />
      )}
      {me && score.error && <p role="status">Não foi possível carregar o progresso deste mês.</p>}
      <MedalGrid
        earned={medals.data}
        activeDays={!me || score.error || score.data?.manual ? null : (score.data?.active_days ?? 0)}
        name={me?.display_name ?? 'Eu'}
        friendCode={friendCode}
      />
    </div>
  );
}
