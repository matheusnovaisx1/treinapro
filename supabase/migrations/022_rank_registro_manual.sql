-- =========================================================
-- 022 — Rank: registro manual de treino durante os testes
-- Rode no SQL Editor do Supabase, depois da 020 e ANTES de publicar o site.
-- A versão anterior do site continua funcionando depois dela.
-- =========================================================

-- ---------- REGISTRO MANUAL (SÓ DURANTE OS TESTES) ----------
-- Treino digitado pela própria pessoa. Fica em tabela separada do que os
-- sensores mediram, conta pontos com o mesmo teto diário e aparece marcado no
-- rank. Nunca vale medalha nem prêmio.
-- Para desligar: update rank_settings set manual_open = false;
-- O botão some e os pontos digitados saem de todos os ranks na hora.
create table rank_settings (
  id boolean primary key default true check (id),
  manual_open boolean not null default false
);
insert into rank_settings (manual_open) values (true);

create table rank_manual_activities (
  id uuid primary key default uuid_generate_v4(),
  profile_id uuid not null references rank_participants(profile_id) on delete cascade,
  region_id smallint not null references rank_regions(id), -- região no momento do registro
  kind text not null check (kind in ('musculacao', 'aerobico')),
  day date not null,
  minutes smallint not null check (minutes between 5 and 180),
  created_at timestamptz not null default now()
);

create index idx_rank_manual_activities_day on rank_manual_activities(day, profile_id);

alter table rank_settings enable row level security;
alter table rank_manual_activities enable row level security;
revoke all on rank_settings, rank_manual_activities from anon, authenticated;
create policy "rank_manual_activities_select_own" on rank_manual_activities for select using (profile_id = auth.uid());
grant select on rank_manual_activities to authenticated;

create trigger trg_rank_manual_activities_added
  after insert on rank_manual_activities
  referencing new table as added
  for each statement execute function rank_activities_added();

create or replace function rank_manual_open()
returns boolean as $$
  select coalesce((select manual_open from rank_settings), false);
$$ language sql security definer stable set search_path = public;

create or replace function rank_manual_add(p_kind text, p_day date, p_minutes integer)
returns void as $$
declare
  v_me rank_participants;
  v_today date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  if not rank_manual_open() then
    raise exception 'MANUAL_CLOSED: o registro manual está desligado';
  end if;
  select * into v_me from rank_participants where profile_id = auth.uid() for update;
  if v_me.profile_id is null then
    raise exception 'NOT_JOINED: entre no rank primeiro';
  end if;
  if p_day is null or p_day > v_today or p_day < v_today - 6 or exists (
    select 1 from rank_closed_seasons where season = date_trunc('month', p_day::timestamp)::date
  ) then
    raise exception 'INVALID_DAY: escolha um dos últimos 7 dias';
  end if;
  if (select count(*) from rank_manual_activities where profile_id = v_me.profile_id and day = p_day) >= 5 then
    raise exception 'DAY_LIMIT: até 5 registros por dia';
  end if;
  insert into rank_manual_activities (profile_id, region_id, kind, day, minutes)
  values (v_me.profile_id, v_me.region_id, p_kind, p_day, p_minutes);
end;
$$ language plpgsql security definer set search_path = public;

create or replace function rank_manual_remove(p_id uuid)
returns void as $$
begin
  delete from rank_manual_activities where id = p_id and profile_id = auth.uid();
  if found then perform rank_refresh_friends(auth.uid()); end if;
end;
$$ language plpgsql security definer set search_path = public;

-- Minutos por pessoa e dia: o que foi medido e, se pedido e ligado, o digitado.
create or replace function rank_daily(p_from date, p_to date, p_manual boolean)
returns table (
  profile_id uuid, region_id smallint, day date, total integer, aerobic integer, strength integer, manual boolean
) as $$
  -- range_agg une horários sobrepostos: relógio e celular registrando a mesma
  -- corrida contam uma vez só.
  with parts as (
    select a.profile_id, a.region_id, (a.started_at at time zone 'America/Sao_Paulo')::date as day,
      rank_minutes(range_agg(tstzrange(a.started_at, a.ended_at))) as total,
      rank_minutes(range_agg(tstzrange(a.started_at, a.ended_at)) filter (where a.kind = 'aerobico')) as aerobic,
      rank_minutes(range_agg(tstzrange(a.started_at, a.ended_at)) filter (where a.kind = 'musculacao')) as strength,
      false as manual
    from rank_activities a
    where a.started_at >= p_from::timestamp at time zone 'America/Sao_Paulo'
      and a.started_at < p_to::timestamp at time zone 'America/Sao_Paulo'
    group by 1, 2, 3
    union all
    select m.profile_id, m.region_id, m.day, m.minutes,
      case when m.kind = 'aerobico' then m.minutes else 0 end,
      case when m.kind = 'musculacao' then m.minutes else 0 end, true
    from rank_manual_activities m
    where p_manual and rank_manual_open() and m.day >= p_from and m.day < p_to
  )
  select p.profile_id, p.region_id, p.day, sum(p.total)::integer, sum(p.aerobic)::integer, sum(p.strength)::integer, bool_or(p.manual)
  from parts p group by 1, 2, 3;
$$ language sql security definer stable set search_path = public;

-- Placar do mês. p_manual = false deixa só o que foi medido (medalhas e prêmio).
create or replace function rank_scores_of(p_season date, p_manual boolean)
returns table (
  profile_id uuid, region_id smallint, points integer, active_days integer,
  minutes integer, aerobic_minutes integer, strength_minutes integer, manual boolean
) as $$
  with scored as (
    select d.*, 40 + least(d.total, 60) as day_points,
      row_number() over (partition by d.profile_id, date_trunc('week', d.day::timestamp) order by d.total desc, d.day) as week_pos
    from rank_daily(
      date_trunc('month', p_season::timestamp)::date,
      (date_trunc('month', p_season::timestamp) + interval '1 month')::date, p_manual
    ) d
    where d.total >= 20
  )
  select
    profile_id, region_id,
    coalesce(sum(day_points) filter (where week_pos <= 5), 0)::integer,
    count(*)::integer,
    sum(least(total, 60))::integer,
    sum(least(aerobic, 60))::integer,
    sum(least(strength, 60))::integer,
    bool_or(manual)
  from scored
  group by profile_id, region_id;
$$ language sql security definer stable set search_path = public;

create or replace function rank_scores(p_season date)
returns table (
  profile_id uuid, region_id smallint, points integer, active_days integer,
  minutes integer, aerobic_minutes integer, strength_minutes integer
) as $$
  select profile_id, region_id, points, active_days, minutes, aerobic_minutes, strength_minutes
  from rank_scores_of(p_season, true);
$$ language sql security definer stable set search_path = public;

-- Mesma nota da 016, com a escolha de contar ou não o que foi digitado.
create or replace function rank_region_scores_of(p_season date, p_manual boolean)
returns table (region_id smallint, participants integer, score numeric, place integer) as $$
  with totals as (
    select s.region_id, count(*)::integer as n, sum(s.points)::numeric as pts
    from rank_scores_of(p_season, p_manual) s group by s.region_id
  ), df as (
    select sum(pts) / sum(n) as avg_points from totals
  )
  select t.region_id, t.n, round((t.pts + 10 * df.avg_points) / (t.n + 10), 1),
    (rank() over (order by round((t.pts + 10 * df.avg_points) / (t.n + 10), 1) desc))::integer
  from totals t cross join df
  where t.n >= 5;
$$ language sql security definer stable set search_path = public;

create or replace function rank_region_scores(p_season date)
returns table (region_id smallint, participants integer, score numeric, place integer) as $$
  select region_id, participants, score, place from rank_region_scores_of(p_season, true);
$$ language sql security definer stable set search_path = public;

create or replace function rank_week_scores(p_week date)
returns table (profile_id uuid, region_id smallint, points integer) as $$
  with scored as (
    select d.*, row_number() over (partition by d.profile_id order by d.total desc, d.day) as pos
    from rank_daily(p_week, p_week + 7, true) d where d.total >= 20
  )
  select s.profile_id, s.region_id, sum(40 + least(s.total, 60))::integer
  from scored s where s.pos <= 5
  group by s.profile_id, s.region_id;
$$ language sql security definer stable set search_path = public;

-- Listas com a coluna "manual". As funções antigas viram atalhos para elas,
-- para a versão anterior do site continuar funcionando.
create or replace function rank_board_rows(
  p_season date, p_region_id smallint default null, p_prize_only boolean default false,
  p_offset integer default 0, p_limit integer default 50
)
returns table (
  n integer, total integer, display_name text, points integer, active_days integer,
  minutes integer, place integer, is_me boolean, in_prize boolean, manual boolean
) as $$
  with entries as (
    select s.*, e.profile_id is not null as in_prize
    from rank_scores_of(p_season, not p_prize_only) s
    left join rank_prize_entries e
      on e.profile_id = s.profile_id and e.season = date_trunc('month', p_season::timestamp)::date
    where p_region_id is null or s.region_id = p_region_id
  ), board as (
    select x.*, p.display_name,
      (rank() over (order by x.points desc, x.active_days desc, x.minutes desc))::integer as pos,
      (row_number() over (order by x.points desc, x.active_days desc, x.minutes desc, p.display_name, x.profile_id))::integer as line,
      (count(*) over ())::integer as lines,
      -- Região com menos de 5 participantes não é divulgada: cada um só vê a si.
      p_region_id is null or (select count(*) from entries) >= 5 as open
    from entries x
    join rank_participants p on p.profile_id = x.profile_id
    where not p_prize_only or x.in_prize
  ), me as (
    select b.line, (select max(a.line) from board a where a.points > b.points) as rival
    from board b where b.profile_id = auth.uid()
  )
  select case when b.open then b.line else 1 end, case when b.open then b.lines else 1 end,
    b.display_name, b.points, b.active_days, b.minutes, b.pos, b.profile_id = auth.uid(), b.in_prize, b.manual
  from board b
  left join me on true
  where auth.uid() is not null
    and (
      (b.open and b.line > p_offset and b.line <= p_offset + least(p_limit, 100))
      or (p_offset = 0 and b.profile_id = auth.uid())
      or (p_offset = 0 and b.open and (b.line = me.rival or b.line between me.line - 1 and me.line + 1))
    )
  order by b.line;
$$ language sql security definer stable set search_path = public;

create or replace function rank_board(
  p_season date, p_region_id smallint default null, p_prize_only boolean default false,
  p_offset integer default 0, p_limit integer default 50
)
returns table (
  n integer, total integer, display_name text, points integer, active_days integer,
  minutes integer, place integer, is_me boolean, in_prize boolean
) as $$
  select n, total, display_name, points, active_days, minutes, place, is_me, in_prize
  from rank_board_rows(p_season, p_region_id, p_prize_only, p_offset, p_limit);
$$ language sql security definer stable set search_path = public;

create or replace function rank_friends_rows(p_season date)
returns table (
  n integer, total integer, display_name text, points integer, active_days integer,
  minutes integer, place integer, is_me boolean, in_prize boolean, manual boolean
) as $$
  with people as (
    select auth.uid() as id
    union
    select case when f.requester_id = auth.uid() then f.addressee_id else f.requester_id end
    from rank_friendships f
    where auth.uid() in (f.requester_id, f.addressee_id) and f.accepted_at is not null
  ), entries as (
    select p.profile_id, p.display_name, coalesce(s.points, 0) as points,
      coalesce(s.active_days, 0) as active_days, coalesce(s.minutes, 0) as minutes, e.profile_id is not null as in_prize,
      coalesce(s.manual, false) as manual
    from people
    join rank_participants p on p.profile_id = people.id
    left join rank_scores_of(p_season, true) s on s.profile_id = p.profile_id
    left join rank_prize_entries e
      on e.profile_id = p.profile_id and e.season = date_trunc('month', p_season::timestamp)::date
  )
  select
    (row_number() over (order by x.points desc, x.active_days desc, x.minutes desc, x.display_name, x.profile_id))::integer,
    (count(*) over ())::integer, x.display_name, x.points, x.active_days, x.minutes,
    (rank() over (order by x.points desc, x.active_days desc, x.minutes desc))::integer,
    x.profile_id = auth.uid(), x.in_prize, x.manual
  from entries x
  order by 1;
$$ language sql security definer stable set search_path = public;

create or replace function rank_friends_board(p_season date)
returns table (
  n integer, total integer, display_name text, points integer, active_days integer,
  minutes integer, place integer, is_me boolean, in_prize boolean
) as $$
  select n, total, display_name, points, active_days, minutes, place, is_me, in_prize
  from rank_friends_rows(p_season);
$$ language sql security definer stable set search_path = public;

-- Medalhas e prêmio: só o que foi medido.
create or replace function rank_close_season(p_season date)
returns integer as $$
declare
  v_season date := date_trunc('month', p_season::timestamp)::date;
  v_count integer;
begin
  if v_season >= date_trunc('month', now() at time zone 'America/Sao_Paulo')::date then
    raise exception 'SEASON_OPEN: o mês ainda não terminou';
  end if;

  insert into rank_closed_seasons (season) values (v_season) on conflict do nothing;
  if not found then return 0; end if;

  insert into rank_medals (profile_id, season, kind, place, region_id)
  with s as (
    select *, count(*) over (partition by region_id) as region_total from rank_scores_of(v_season, false)
  ), ranked as (
    select profile_id, region_id, 'geral' as kind,
      rank() over (order by points desc, active_days desc, minutes desc) as place from s
    union all
    select profile_id, region_id, 'regiao',
      rank() over (partition by region_id order by points desc, active_days desc, minutes desc) from s where region_total >= 5
    union all
    select profile_id, region_id, 'aerobico', rank() over (order by aerobic_minutes desc) from s where aerobic_minutes > 0
    union all
    select profile_id, region_id, 'musculacao', rank() over (order by strength_minutes desc) from s where strength_minutes > 0
    union all
    select profile_id, region_id, 'constancia', 1 from s where active_days >= 12
    union all
    select s.profile_id, s.region_id, 'regiao_campea', 1
      from s join rank_region_scores_of(v_season, false) r on r.region_id = s.region_id and r.place = 1
  )
  select profile_id, v_season, kind, place::smallint, region_id from ranked where place <= 3;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$ language plpgsql security definer set search_path = public;

create or replace function rank_prize_standings(p_season date)
returns table (profile_id uuid, points integer, place integer) as $$
  select s.profile_id, s.points,
    (rank() over (order by s.points desc, s.active_days desc, s.minutes desc))::integer
  from rank_scores_of(p_season, false) s
  join rank_prize_entries e
    on e.profile_id = s.profile_id and e.season = date_trunc('month', p_season::timestamp)::date
  order by 3;
$$ language sql security definer stable set search_path = public;

-- Trocar de região também fica travado depois de um registro manual no mês.
create or replace function rank_join(p_region_id smallint, p_display_name text)
returns void as $$
declare
  v_name text := regexp_replace(btrim(p_display_name), '\s+', ' ', 'g');
  v_current smallint;
begin
  if not exists (select 1 from profiles where id = auth.uid() and role = 'aluno') then
    raise exception 'NOT_AUTHORIZED: o rank é para alunos';
  end if;

  select region_id into v_current from rank_participants where profile_id = auth.uid() for update;

  -- Trocar de região no meio do mês deixaria a pessoa escolher onde é mais fácil ganhar.
  if v_current is distinct from p_region_id and (exists (
    select 1 from rank_activities
    where profile_id = auth.uid()
      and started_at >= date_trunc('month', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo'
  ) or exists (
    select 1 from rank_manual_activities
    where profile_id = auth.uid()
      and day >= date_trunc('month', now() at time zone 'America/Sao_Paulo')::date
  )) then
    raise exception 'REGION_LOCKED: você já treinou neste mês; a região pode ser trocada no mês que vem';
  end if;

  insert into rank_participants (profile_id, region_id, display_name)
  values (auth.uid(), p_region_id, v_name)
  on conflict (profile_id) do update
    set region_id = excluded.region_id, display_name = excluded.display_name;
end;
$$ language plpgsql security definer set search_path = public;

revoke all on function
  rank_manual_open(), rank_manual_add(text, date, integer), rank_manual_remove(uuid), rank_daily(date, date, boolean),
  rank_scores_of(date, boolean), rank_region_scores_of(date, boolean),
  rank_board_rows(date, smallint, boolean, integer, integer), rank_friends_rows(date)
from public, anon, authenticated;

grant execute on function
  rank_manual_open(), rank_manual_add(text, date, integer), rank_manual_remove(uuid),
  rank_board_rows(date, smallint, boolean, integer, integer), rank_friends_rows(date)
to authenticated;
