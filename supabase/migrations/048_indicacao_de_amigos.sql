-- =========================================================
-- 048 — Indicação de amigos, com medalha
-- Rode no SQL Editor do Supabase ANTES de publicar o site. Não depende da 046 nem da 047.
-- Pode ser rodada de novo, e a versão anterior do site continua funcionando.
-- =========================================================
begin;

-- Quem entrou no app pelo link de amigo (/amigo/...) de outra pessoa. Uma linha por
-- conta nova. Apagar qualquer uma das contas apaga a linha; a medalha já ganha fica.
create table if not exists referrals (
  invited_id uuid primary key references profiles(id) on delete cascade,
  inviter_id uuid not null references profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  trained_at timestamptz, -- quando completou os 3 dias de treino; nulo = ainda não
  check (invited_id <> inviter_id)
);
create index if not exists idx_referrals_inviter on referrals(inviter_id);

-- Sem policy e sem grant: o app só chega aqui pelas funções abaixo.
alter table referrals enable row level security;
revoke all on referrals from anon, authenticated;

-- A medalha entra na mesma tabela das outras: uma por mês, sem pódio (place = 1).
alter table rank_medals drop constraint if exists rank_medals_kind_check;
alter table rank_medals add constraint rank_medals_kind_check
  check (kind in ('geral', 'regiao', 'aerobico', 'musculacao', 'constancia', 'regiao_campea', 'indicacao'));

-- Chamada logo depois de criar o perfil. Só vale para conta de aluno criada há menos
-- de um dia, uma vez só: quem já usava o app não conta como gente nova.
create or replace function referral_claim(p_code text)
returns boolean as $$
begin
  insert into referrals (invited_id, inviter_id)
  select p.id, c.profile_id
  from profiles p
  join rank_friend_codes c on c.code = p_code and c.profile_id <> p.id
  where p.id = auth.uid() and p.role = 'aluno' and p.created_at > now() - interval '1 day'
  on conflict do nothing;
  return found;
end;
$$ language plpgsql security definer set search_path = public;

-- Dias diferentes, no fuso de Brasília, em que a pessoa treinou desde que entrou: treino
-- concluído no app ou dia que valeu ponto no rank (20 minutos). Data antes da entrada ou
-- no futuro não conta, então os 3 dias precisam mesmo passar.
create or replace function referral_days(p_profile uuid, p_since timestamptz)
returns integer as $$
  select count(*)::integer from (
    select (l.completed_at at time zone 'America/Sao_Paulo')::date as day
    from workout_logs l join students s on s.id = l.student_id
    where s.profile_id = p_profile
    union
    select d.day from (
      select (a.started_at at time zone 'America/Sao_Paulo')::date as day,
        rank_minutes(range_agg(tstzrange(a.started_at, a.ended_at))) as minutes
      from rank_activities a where a.profile_id = p_profile group by 1
      union all
      select m.day, m.minutes from rank_manual_activities m
      where m.profile_id = p_profile and rank_manual_open()
    ) d group by d.day having sum(d.minutes) >= 20
  ) days
  where day between (p_since at time zone 'America/Sao_Paulo')::date and (now() at time zone 'America/Sao_Paulo')::date;
$$ language sql security definer stable set search_path = public;

-- Confere quem completou os 3 dias e entrega a medalha do mês a quem indicou. Sem
-- p_inviter, confere todos (rotina diária). Devolve quem acabou de ter amigo completando.
-- Quem indicou e saiu do rank fica esperando: a medalha é do rank.
create or replace function referral_settle(p_inviter uuid default null)
returns table (inviter_id uuid, friends integer, new_medal boolean) as $$
#variable_conflict use_column
begin
  return query
  with done as (
    update referrals r set trained_at = now()
    where r.trained_at is null
      and (p_inviter is null or r.inviter_id = p_inviter)
      and exists (select 1 from rank_participants p where p.profile_id = r.inviter_id)
      and referral_days(r.invited_id, r.created_at) >= 3
    returning r.inviter_id
  ), counted as (
    select d.inviter_id, count(*)::integer as n from done d group by 1
  ), medals as (
    insert into rank_medals (profile_id, season, kind, place, region_id)
    select p.profile_id, date_trunc('month', now() at time zone 'America/Sao_Paulo')::date, 'indicacao', 1, p.region_id
    from counted c join rank_participants p on p.profile_id = c.inviter_id
    on conflict do nothing
    returning profile_id
  )
  select c.inviter_id, c.n, m.profile_id is not null
  from counted c left join medals m on m.profile_id = c.inviter_id;
end;
$$ language plpgsql security definer set search_path = public;

-- Minhas indicações, só em números: não diz quem treinou nem quando.
create or replace function referral_mine()
returns table (waiting integer, trained integer) as $$
begin
  if auth.uid() is null then return; end if;
  perform referral_settle(auth.uid());
  return query
  select (count(*) filter (where r.trained_at is null))::integer, count(r.trained_at)::integer
  from referrals r where r.inviter_id = auth.uid();
end;
$$ language plpgsql security definer set search_path = public;

revoke all on function referral_claim(text), referral_days(uuid, timestamptz), referral_settle(uuid), referral_mine()
from public, anon, authenticated;
grant execute on function referral_claim(text), referral_mine() to authenticated;
grant execute on function referral_settle(uuid) to service_role;

commit;
