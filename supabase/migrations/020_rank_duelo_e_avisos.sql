-- =========================================================
-- 020 — Rank: duelo semanal entre regiões e aviso de amigo
-- Rode no SQL Editor do Supabase, depois da 019 e ANTES de publicar o site.
-- A versão anterior do site continua funcionando depois dela.
-- =========================================================

-- ---------- DUELO DA SEMANA ----------
-- Toda semana (seg-dom, Brasília) as 35 regiões entram em algum duelo:
--   * região com 5 ou mais inscritos enfrenta outra, por sorteio (duelo 1, 2, 3...);
--   * as demais, e a que sobrar no sorteio, formam dois times (duelo 0). Assim dá
--     para jogar desde o começo, com pouca gente em cada região.
-- Nota do lado: pontos da semana divididos pelos inscritos, com o mesmo ajuste da
-- nota mensal para lado pequeno não levar vantagem. Quem treina sempre ajuda.
-- O placar só abre com 5 pessoas pontuando em cada lado (privacidade).
create table rank_duels (
  week date not null, -- segunda-feira
  duel smallint not null,
  score_1 numeric,
  score_2 numeric,
  winner smallint check (winner between 0 and 2), -- 0 = empate; nulo = sem placar
  closed_at timestamptz,
  primary key (week, duel)
);

create table rank_duel_regions (
  week date not null,
  region_id smallint not null references rank_regions(id),
  duel smallint not null,
  side smallint not null check (side in (1, 2)),
  primary key (week, region_id),
  foreign key (week, duel) references rank_duels(week, duel) on delete cascade
);

-- Pontos de cada pessoa na semana: os 5 melhores dias, como no rank do mês.
create or replace function rank_week_scores(p_week date)
returns table (profile_id uuid, region_id smallint, points integer) as $$
  with daily as (
    select a.profile_id, a.region_id, (a.started_at at time zone 'America/Sao_Paulo')::date as day,
      rank_minutes(range_agg(tstzrange(a.started_at, a.ended_at))) as total
    from rank_activities a
    where a.started_at >= p_week::timestamp at time zone 'America/Sao_Paulo'
      and a.started_at < (p_week + 7)::timestamp at time zone 'America/Sao_Paulo'
    group by 1, 2, 3
  ), scored as (
    select d.*, row_number() over (partition by d.profile_id order by d.total desc, d.day) as pos
    from daily d where d.total >= 20
  )
  select s.profile_id, s.region_id, sum(40 + least(s.total, 60))::integer
  from scored s where s.pos <= 5
  group by s.profile_id, s.region_id;
$$ language sql security definer stable set search_path = public;

create or replace function rank_duel_scores(p_week date)
returns table (duel smallint, side smallint, scorers integer, score numeric) as $$
  with people as (
    select p.profile_id, p.region_id, 0 as points from rank_participants p
    where p.consent_at < p_week::timestamp at time zone 'America/Sao_Paulo'
    union all
    select s.profile_id, s.region_id, s.points from rank_week_scores(p_week) s
  ), sides as (
    select r.duel, r.side,
      count(distinct x.profile_id)::numeric as n,
      (count(distinct x.profile_id) filter (where x.points > 0))::integer as scorers,
      coalesce(sum(x.points), 0)::numeric as pts
    from rank_duel_regions r
    left join people x on x.region_id = r.region_id
    where r.week = p_week
    group by r.duel, r.side
  ), averaged as (
    select s.*, coalesce(sum(s.pts) over (partition by s.duel) / nullif(sum(s.n) over (partition by s.duel), 0), 0) as mean
    from sides s
  )
  select a.duel, a.side, a.scorers, round((a.pts + 10 * a.mean) / (a.n + 10), 1) from averaged a;
$$ language sql security definer stable set search_path = public;

-- Sorteia a semana atual na primeira consulta e fecha as que já passaram. O
-- resultado fecha na quarta-feira, para entrar o treino de quem abriu o app depois.
create or replace function rank_duel_prepare()
returns void as $$
declare
  v_today date := (now() at time zone 'America/Sao_Paulo')::date;
  v_week date := date_trunc('week', v_today::timestamp)::date;
  v_open date;
begin
  if exists (select 1 from rank_duels where week = v_week)
    and not exists (select 1 from rank_duels where closed_at is null and week + 9 <= v_today) then
    return;
  end if;
  perform pg_advisory_xact_lock(hashtext('rank_duel_prepare'));

  if not exists (select 1 from rank_duels where week = v_week) then
    create temp table _duel on commit drop as
    with sized as (
      select r.id, (select count(*) from rank_participants p where p.region_id = r.id) as n from rank_regions r
    ), drawn as (
      select s.id, row_number() over (order by random()) as pos, count(*) over () as total from sized s where s.n >= 5
    ), paired as (
      select d.id, ((d.pos + 1) / 2)::smallint as duel, (2 - d.pos % 2)::smallint as side
      from drawn d where d.pos <= d.total - d.total % 2
    ), rest as (
      select s.id, row_number() over (order by s.n desc, random()) as pos from sized s
      where s.id not in (select id from paired)
    )
    select id, duel, side from paired
    union all
    -- 1, 2, 2, 1, 1, 2, 2, 1...: equilibra quantos inscritos cada time tem
    select id, 0::smallint, (case when pos % 4 in (0, 1) then 1 else 2 end)::smallint from rest;

    insert into rank_duels (week, duel) select distinct v_week, duel from _duel;
    insert into rank_duel_regions (week, region_id, duel, side) select v_week, id, duel, side from _duel;
    drop table _duel;
  end if;

  for v_open in select distinct week from rank_duels where closed_at is null and week + 9 <= v_today loop
    update rank_duels d
    set closed_at = now(),
      score_1 = case when s.open then s.score_1 end,
      score_2 = case when s.open then s.score_2 end,
      winner = case when s.open then case when s.score_1 > s.score_2 then 1 when s.score_2 > s.score_1 then 2 else 0 end end
    from (
      select x.duel, min(x.scorers) >= 5 and count(*) = 2 as open,
        max(x.score) filter (where x.side = 1) as score_1, max(x.score) filter (where x.side = 2) as score_2
      from rank_duel_scores(v_open) x group by x.duel
    ) s
    where d.week = v_open and d.duel = s.duel and d.closed_at is null;
  end loop;
end;
$$ language plpgsql security definer set search_path = public, pg_temp;

-- Duelos desta semana, ou da passada (p_last). side_1 e side_2 são ids de região.
create or replace function rank_duel_board(p_last boolean default false)
returns table (
  duel smallint, side_1 smallint[], side_2 smallint[], score_1 numeric, score_2 numeric,
  winner smallint, closed boolean, my_side smallint
) as $$
declare
  v_week date := date_trunc('week', now() at time zone 'America/Sao_Paulo')::date - case when p_last then 7 else 0 end;
begin
  if auth.uid() is null then return; end if;
  perform rank_duel_prepare();

  return query
  with sides as (
    select r.duel as d, r.side as s, array_agg(r.region_id order by r.region_id) as ids,
      bool_or(r.region_id = (select p.region_id from rank_participants p where p.profile_id = auth.uid())) as mine
    from rank_duel_regions r where r.week = v_week group by r.duel, r.side
  ), live as (
    select x.duel as d, x.side as s,
      case when min(x.scorers) over (partition by x.duel) >= 5 then x.score end as score
    from rank_duel_scores(v_week) x
  )
  select k.duel, a.ids, b.ids,
    case when k.closed_at is null then la.score else k.score_1 end,
    case when k.closed_at is null then lb.score else k.score_2 end,
    k.winner, k.closed_at is not null,
    case when a.mine then 1 when b.mine then 2 end::smallint
  from rank_duels k
  join sides a on a.d = k.duel and a.s = 1
  join sides b on b.d = k.duel and b.s = 2
  left join live la on la.d = k.duel and la.s = 1
  left join live lb on lb.d = k.duel and lb.s = 2
  where k.week = v_week
  order by k.duel;
end;
$$ language plpgsql security definer set search_path = public;

-- Meus pontos na semana e o retrospecto da minha região nos duelos já fechados.
create or replace function rank_duel_me()
returns table (points integer, wins integer, duels integer) as $$
  select
    coalesce((
      select sum(s.points) from rank_week_scores(date_trunc('week', now() at time zone 'America/Sao_Paulo')::date) s
      where s.profile_id = p.profile_id
    ), 0)::integer,
    (select count(*) from rank_duel_regions r join rank_duels d using (week, duel)
      where r.region_id = p.region_id and d.winner = r.side)::integer,
    (select count(*) from rank_duel_regions r join rank_duels d using (week, duel)
      where r.region_id = p.region_id and d.winner is not null)::integer
  from rank_participants p where p.profile_id = auth.uid();
$$ language sql security definer stable set search_path = public;

-- ---------- AVISO: UM AMIGO PASSOU VOCÊ ----------
alter table rank_participants
  add column friend_alerts boolean not null default true,
  add column alert_pushed_at timestamptz; -- último aviso no celular: no máximo um por dia

-- Quem estava na frente na última conta. Sem isso não há como saber que alguém passou.
alter table rank_friendships
  add column leader_id uuid,
  add column leader_season date;

-- No máximo um aviso por amigo; some quando a amizade acaba ou a pessoa retoma a frente.
create table rank_friend_alerts (
  friendship_id uuid not null references rank_friendships(id) on delete cascade,
  recipient_id uuid not null references rank_participants(profile_id) on delete cascade,
  created_at timestamptz not null default now(),
  seen_at timestamptz,
  pushed_at timestamptz,
  primary key (friendship_id, recipient_id)
);
create index idx_rank_friend_alerts_recipient on rank_friend_alerts(recipient_id);

-- Refaz a comparação de uma pessoa com cada amigo, depois que ela pontua ou aceita alguém.
create or replace function rank_refresh_friends(p_profile uuid)
returns void as $$
declare
  v_season date := date_trunc('month', now() at time zone 'America/Sao_Paulo')::date;
  v_leader uuid;
  r record;
begin
  for r in
    select f.id, f.leader_id, f.leader_season, o.profile_id as other, o.friend_alerts,
      coalesce(mine.points, 0) as my_points, coalesce(theirs.points, 0) as their_points
    from rank_friendships f
    join rank_participants o
      on o.profile_id = case when f.requester_id = p_profile then f.addressee_id else f.requester_id end
    left join rank_scores(v_season) mine on mine.profile_id = p_profile
    left join rank_scores(v_season) theirs on theirs.profile_id = o.profile_id
    where p_profile in (f.requester_id, f.addressee_id) and f.accepted_at is not null
    order by f.id
    for update of f
  loop
    -- Empate não muda quem estava na frente.
    v_leader := case
      when r.my_points > r.their_points then p_profile
      when r.their_points > r.my_points then r.other
      when r.leader_season = v_season then r.leader_id end;

    if v_leader = p_profile then
      delete from rank_friend_alerts where friendship_id = r.id and recipient_id = p_profile;
      if r.leader_season = v_season and r.leader_id = r.other and r.friend_alerts then
        insert into rank_friend_alerts (friendship_id, recipient_id) values (r.id, r.other)
        on conflict (friendship_id, recipient_id) do update set created_at = now(), seen_at = null, pushed_at = null;
      end if;
    end if;

    update rank_friendships set leader_id = v_leader, leader_season = v_season
    where id = r.id and (leader_id is distinct from v_leader or leader_season is distinct from v_season);
  end loop;
end;
$$ language plpgsql security definer set search_path = public;

-- Aceitar também marca quem está na frente, para o primeiro aviso já sair certo.
create or replace function rank_friendship_accepted()
returns trigger as $$
begin
  perform rank_refresh_friends(new.requester_id);
  return null;
end;
$$ language plpgsql security definer set search_path = public;

create trigger trg_rank_friendship_accepted
  after update of accepted_at on rank_friendships
  for each row when (old.accepted_at is null and new.accepted_at is not null)
  execute function rank_friendship_accepted();

-- Atividade nova no rank refaz a comparação uma vez por envio.
create or replace function rank_activities_added()
returns trigger as $$
declare
  v_profile uuid;
begin
  for v_profile in select distinct profile_id from added loop
    perform rank_refresh_friends(v_profile);
  end loop;
  return null;
end;
$$ language plpgsql security definer set search_path = public;

create trigger trg_rank_activities_added
  after insert on rank_activities
  referencing new table as added
  for each statement execute function rank_activities_added();

-- Avisos que ainda não vi, de amigos que continuam na minha frente neste mês.
create or replace function rank_alerts()
returns table (display_name text, gap integer) as $$
  with season as (
    select date_trunc('month', now() at time zone 'America/Sao_Paulo')::date as d
  ), scores as (
    select s.profile_id, s.points from season, rank_scores(season.d) s
  )
  select p.display_name, (theirs.points - coalesce(mine.points, 0) + 1)::integer
  from rank_friend_alerts a
  join rank_friendships f on f.id = a.friendship_id and f.accepted_at is not null
  join rank_participants p
    on p.profile_id = case when f.requester_id = auth.uid() then f.addressee_id else f.requester_id end
  join scores theirs on theirs.profile_id = p.profile_id
  left join scores mine on mine.profile_id = auth.uid()
  where a.recipient_id = auth.uid() and a.seen_at is null
    and a.created_at >= (select d from season)::timestamp at time zone 'America/Sao_Paulo'
    and theirs.points > coalesce(mine.points, 0)
  order by 2, 1;
$$ language sql security definer stable set search_path = public;

create or replace function rank_alerts_seen()
returns void as $$
  update rank_friend_alerts set seen_at = now() where recipient_id = auth.uid() and seen_at is null;
$$ language sql security definer set search_path = public;

create or replace function rank_set_friend_alerts(p_on boolean)
returns void as $$
  update rank_participants set friend_alerts = p_on where profile_id = auth.uid();
  delete from rank_friend_alerts where recipient_id = auth.uid() and not p_on;
$$ language sql security definer set search_path = public;

-- Quem deve receber agora, no celular, o aviso de que p_actor passou. Reserva o
-- envio: no máximo um por dia para cada pessoa, e só entre 8h e 21h de Brasília.
create or replace function rank_claim_alert_pushes(p_actor uuid)
returns table (recipient_id uuid, actor_name text) as $$
declare
  v_now timestamp := now() at time zone 'America/Sao_Paulo';
begin
  if extract(hour from v_now) not between 8 and 20 then return; end if;

  return query
  with due as (
    update rank_participants p set alert_pushed_at = now()
    where p.friend_alerts
      and (p.alert_pushed_at is null or (p.alert_pushed_at at time zone 'America/Sao_Paulo')::date < v_now::date)
      and exists (
        select 1 from rank_friend_alerts a join rank_friendships f on f.id = a.friendship_id
        where a.recipient_id = p.profile_id and a.pushed_at is null and a.seen_at is null
          and a.created_at > now() - interval '1 hour'
          and p_actor in (f.requester_id, f.addressee_id) and p_actor <> p.profile_id
      )
    returning p.profile_id
  ), marked as (
    update rank_friend_alerts a set pushed_at = now()
    from due where a.recipient_id = due.profile_id and a.pushed_at is null
  )
  select due.profile_id, (select n.display_name from rank_participants n where n.profile_id = p_actor) from due;
end;
$$ language plpgsql security definer set search_path = public;

-- ---------- PERMISSÕES ----------
-- Tabelas sem policy e sem grant: o app só chega nelas pelas funções.
alter table rank_duels enable row level security;
alter table rank_duel_regions enable row level security;
alter table rank_friend_alerts enable row level security;
revoke all on rank_duels, rank_duel_regions, rank_friend_alerts from anon, authenticated;

revoke all on function
  rank_week_scores(date), rank_duel_scores(date), rank_duel_prepare(), rank_duel_board(boolean), rank_duel_me(),
  rank_refresh_friends(uuid), rank_friendship_accepted(), rank_activities_added(), rank_alerts(), rank_alerts_seen(),
  rank_set_friend_alerts(boolean), rank_claim_alert_pushes(uuid)
from public, anon, authenticated;

grant execute on function
  rank_duel_board(boolean), rank_duel_me(), rank_alerts(), rank_alerts_seen(), rank_set_friend_alerts(boolean)
to authenticated;

grant execute on function rank_claim_alert_pushes(uuid) to service_role;
