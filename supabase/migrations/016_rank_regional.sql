-- =========================================================
-- 016 — Rank por região (DF), mapa de calor e medalhas
-- Rode no SQL Editor do Supabase, depois da 015.
--
-- Regra de pontuação (espelhada em src/lib/rank.ts):
--   * dia com pelo menos 20 min de treino = 40 pontos + 1 ponto por minuto,
--     contando até 60 min -> no máximo 100 pontos por dia;
--   * em cada semana (seg-dom) contam os 5 melhores dias -> descansar não custa posição.
-- O tempo é medido pelo relógio do BANCO entre iniciar e concluir. O aluno não
-- consegue gravar duração nem data: não há policy de escrita, só as RPCs abaixo.
--
-- Por que não usar workout_logs: lá o próprio aluno grava completed_at e
-- duration_seconds, então bastaria editar a requisição para ganhar o rank.
-- =========================================================

create table rank_regions (
  id smallint primary key, -- número oficial da região administrativa (RA)
  name text not null unique
);

insert into rank_regions (id, name) values
  (1, 'Plano Piloto'), (2, 'Gama'), (3, 'Taguatinga'), (4, 'Brazlândia'),
  (5, 'Sobradinho'), (6, 'Planaltina'), (7, 'Paranoá'), (8, 'Núcleo Bandeirante'),
  (9, 'Ceilândia'), (10, 'Guará'), (11, 'Cruzeiro'), (12, 'Samambaia'),
  (13, 'Santa Maria'), (14, 'São Sebastião'), (15, 'Recanto das Emas'), (16, 'Lago Sul'),
  (17, 'Riacho Fundo'), (18, 'Lago Norte'), (19, 'Candangolândia'), (20, 'Águas Claras'),
  (21, 'Riacho Fundo II'), (22, 'Sudoeste/Octogonal'), (23, 'Varjão'), (24, 'Park Way'),
  (25, 'SCIA/Estrutural'), (26, 'Sobradinho II'), (27, 'Jardim Botânico'), (28, 'Itapoã'),
  (29, 'SIA'), (30, 'Vicente Pires'), (31, 'Fercal'), (32, 'Sol Nascente/Pôr do Sol'),
  (33, 'Arniqueira'), (34, 'Arapoanga'), (35, 'Água Quente');

-- Participação é opcional. A região é declarada pela pessoa: o app nunca lê GPS.
create table rank_participants (
  profile_id uuid primary key references profiles(id) on delete cascade,
  region_id smallint not null references rank_regions(id),
  display_name text not null check (char_length(display_name) between 2 and 24),
  consent_at timestamptz not null default now()
);

create table rank_sessions (
  id uuid primary key default uuid_generate_v4(),
  profile_id uuid not null references rank_participants(profile_id) on delete cascade,
  region_id smallint not null references rank_regions(id), -- região no momento do treino
  kind text not null check (kind in ('musculacao', 'aerobico')),
  workout_id uuid references workouts(id) on delete set null,
  day_key text,
  started_at timestamptz not null default now(),
  ended_at timestamptz
);

create index idx_rank_sessions_started_at on rank_sessions(started_at) where ended_at is not null;
create index idx_rank_sessions_profile_id on rank_sessions(profile_id);
-- Um treino por vez: impede somar minutos em paralelo.
create unique index uniq_rank_open_session on rank_sessions(profile_id) where ended_at is null;

create table rank_medals (
  id uuid primary key default uuid_generate_v4(),
  profile_id uuid not null references rank_participants(profile_id) on delete cascade,
  season date not null, -- primeiro dia do mês
  kind text not null check (kind in ('geral', 'regiao', 'aerobico', 'musculacao', 'constancia', 'regiao_campea')),
  place smallint not null check (place between 1 and 3),
  region_id smallint not null references rank_regions(id),
  unique (profile_id, season, kind)
);

create table rank_closed_seasons (
  season date primary key,
  closed_at timestamptz not null default now()
);

-- Quem pagou a taxa do mês. DESLIGADO nesta versão: nada no app grava aqui.
-- Só o servidor (service role) poderá gravar, quando a questão legal estiver resolvida.
create table rank_prize_entries (
  profile_id uuid not null references rank_participants(profile_id) on delete cascade,
  season date not null,
  paid_at timestamptz not null,
  primary key (profile_id, season)
);

alter table rank_regions enable row level security;
alter table rank_participants enable row level security;
alter table rank_sessions enable row level security;
alter table rank_medals enable row level security;
alter table rank_closed_seasons enable row level security;
alter table rank_prize_entries enable row level security;

create policy "rank_regions_select" on rank_regions for select to authenticated using (true);
create policy "rank_participants_select_own" on rank_participants for select using (profile_id = auth.uid());
create policy "rank_sessions_select_own" on rank_sessions for select using (profile_id = auth.uid());
create policy "rank_medals_select_own" on rank_medals for select using (profile_id = auth.uid());
-- rank_closed_seasons e rank_prize_entries: sem policy, só service role.

-- O Supabase concede tudo a anon/authenticated por padrão; aqui fica só leitura.
revoke all on rank_regions, rank_participants, rank_sessions, rank_medals,
  rank_closed_seasons, rank_prize_entries from anon, authenticated;
grant select on rank_regions, rank_participants, rank_sessions, rank_medals to authenticated;

-- ---------- PARTICIPAÇÃO ----------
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
  if v_current is distinct from p_region_id and exists (
    select 1 from rank_sessions
    where profile_id = auth.uid()
      and started_at >= date_trunc('month', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo'
  ) then
    raise exception 'REGION_LOCKED: você já treinou neste mês; a região pode ser trocada no mês que vem';
  end if;

  insert into rank_participants (profile_id, region_id, display_name)
  values (auth.uid(), p_region_id, v_name)
  on conflict (profile_id) do update
    set region_id = excluded.region_id, display_name = excluded.display_name;
end;
$$ language plpgsql security definer set search_path = public;

-- Sair apaga treinos do rank e medalhas (a exclusão cascateia).
create or replace function rank_leave()
returns void as $$
  delete from rank_participants where profile_id = auth.uid();
$$ language sql security definer set search_path = public;

-- ---------- CRONÔMETRO ----------
-- Devolve o início medido pelo banco, ou null se a pessoa não participa do rank.
-- Retoma o mesmo treino se a página foi recarregada. Um aeróbico em andamento é
-- concluído (a pessoa emendou a musculação); uma ficha não concluída é descartada,
-- assim como qualquer treino aberto há mais de 3 h, porque foi esquecido.
create or replace function rank_start(p_kind text, p_workout_id uuid default null, p_day_key text default null)
returns timestamptz as $$
declare
  v_region smallint;
  v_started timestamptz;
begin
  select region_id into v_region from rank_participants where profile_id = auth.uid() for update;
  if v_region is null then return null; end if;

  if p_workout_id is not null and not exists (
    select 1 from workouts w where w.id = p_workout_id and is_owner_of_student(w.student_id)
  ) then
    raise exception 'NOT_AUTHORIZED: este treino não é seu';
  end if;

  select started_at into v_started from rank_sessions
  where profile_id = auth.uid() and ended_at is null and kind = p_kind
    and workout_id is not distinct from p_workout_id and day_key is not distinct from p_day_key
    and started_at > now() - interval '3 hours';
  if v_started is not null then return v_started; end if;

  update rank_sessions set ended_at = now()
  where profile_id = auth.uid() and ended_at is null and kind = 'aerobico' and p_kind <> 'aerobico'
    and started_at > now() - interval '3 hours';
  delete from rank_sessions where profile_id = auth.uid() and ended_at is null;
  insert into rank_sessions (profile_id, region_id, kind, workout_id, day_key)
  values (auth.uid(), v_region, p_kind, p_workout_id, p_day_key)
  returning started_at into v_started;
  return v_started;
end;
$$ language plpgsql security definer set search_path = public;

-- Devolve os minutos registrados, ou null se não havia treino válido em aberto.
create or replace function rank_finish(p_kind text)
returns integer as $$
declare v_minutes integer;
begin
  delete from rank_sessions
  where profile_id = auth.uid() and ended_at is null and started_at <= now() - interval '3 hours';

  update rank_sessions set ended_at = now()
  where profile_id = auth.uid() and ended_at is null and kind = p_kind
  returning floor(extract(epoch from ended_at - started_at) / 60)::integer into v_minutes;
  return v_minutes;
end;
$$ language plpgsql security definer set search_path = public;

create or replace function rank_cancel()
returns void as $$
  delete from rank_sessions where profile_id = auth.uid() and ended_at is null;
$$ language sql security definer set search_path = public;

-- ---------- PONTUAÇÃO (interna) ----------
create or replace function rank_scores(p_season date)
returns table (
  profile_id uuid, region_id smallint, points integer, active_days integer,
  minutes integer, aerobic_minutes integer, strength_minutes integer
) as $$
  with daily as (
    select
      s.profile_id, s.region_id,
      (s.started_at at time zone 'America/Sao_Paulo')::date as day,
      floor(sum(extract(epoch from s.ended_at - s.started_at)) / 60)::integer as total,
      floor(coalesce(sum(extract(epoch from s.ended_at - s.started_at)) filter (where s.kind = 'aerobico'), 0) / 60)::integer as aerobic,
      floor(coalesce(sum(extract(epoch from s.ended_at - s.started_at)) filter (where s.kind = 'musculacao'), 0) / 60)::integer as strength
    from rank_sessions s
    where s.ended_at is not null
      and s.started_at >= date_trunc('month', p_season::timestamp) at time zone 'America/Sao_Paulo'
      and s.started_at < (date_trunc('month', p_season::timestamp) + interval '1 month') at time zone 'America/Sao_Paulo'
    group by 1, 2, 3
  ), scored as (
    select d.*, 40 + least(d.total, 60) as day_points,
      row_number() over (partition by d.profile_id, date_trunc('week', d.day::timestamp) order by d.total desc, d.day) as week_pos
    from daily d
    where d.total >= 20
  )
  select
    profile_id, region_id,
    coalesce(sum(day_points) filter (where week_pos <= 5), 0)::integer,
    count(*)::integer,
    sum(least(total, 60))::integer,
    sum(least(aerobic, 60))::integer,
    sum(least(strength, 60))::integer
  from scored
  group by profile_id, region_id;
$$ language sql security definer stable set search_path = public;

-- Nota da região: média por participante, puxada para a média do DF como se a
-- região tivesse mais 10 pessoas medianas. Assim uma região com 5 pessoas muito
-- ativas não passa na frente de outra com 200 só por ser pequena.
-- Com menos de 5 participantes a região não é divulgada (privacidade).
create or replace function rank_region_scores(p_season date)
returns table (region_id smallint, participants integer, score numeric, place integer) as $$
  with totals as (
    select s.region_id, count(*)::integer as n, sum(s.points)::numeric as pts
    from rank_scores(p_season) s group by s.region_id
  ), df as (
    select sum(pts) / sum(n) as avg_points from totals
  )
  select t.region_id, t.n, round((t.pts + 10 * df.avg_points) / (t.n + 10), 1),
    (rank() over (order by round((t.pts + 10 * df.avg_points) / (t.n + 10), 1) desc))::integer
  from totals t cross join df
  where t.n >= 5;
$$ language sql security definer stable set search_path = public;

-- ---------- LEITURA PELO APP ----------
-- Todas as 35 regiões; as que não têm 5 participantes voltam sem números.
create or replace function rank_region_board(p_season date)
returns table (region_id smallint, name text, participants integer, score numeric, place integer) as $$
  select r.id, r.name, s.participants, s.score, s.place
  from rank_regions r
  left join rank_region_scores(p_season) s on s.region_id = r.id
  where auth.uid() is not null
  order by s.place nulls last, r.name;
$$ language sql security definer stable set search_path = public;

-- Rank de pessoas: DF inteiro (p_region_id null) ou uma região. Devolve os 50
-- primeiros e a própria pessoa. Nunca devolve id, nome real ou e-mail.
-- Em região com menos de 5 participantes, a pessoa só vê a própria linha.
create or replace function rank_leaderboard(p_season date, p_region_id smallint default null)
returns table (
  display_name text, points integer, active_days integer, minutes integer, place integer, is_me boolean
) as $$
  with board as (
    select s.*, (rank() over (order by s.points desc, s.active_days desc, s.minutes desc))::integer as pos,
      count(*) over () as total
    from rank_scores(p_season) s
    where p_region_id is null or s.region_id = p_region_id
  )
  select p.display_name, b.points, b.active_days, b.minutes, b.pos, b.profile_id = auth.uid()
  from board b
  join rank_participants p on p.profile_id = b.profile_id
  where auth.uid() is not null
    and (b.profile_id = auth.uid() or (b.pos <= 50 and (p_region_id is null or b.total >= 5)))
  order by b.pos, p.display_name;
$$ language sql security definer stable set search_path = public;

-- ---------- FECHAMENTO DO MÊS ----------
-- Grava as medalhas de um mês encerrado. Rodar de novo não duplica nada.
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
    select *, count(*) over (partition by region_id) as region_total from rank_scores(v_season)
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
      from s join rank_region_scores(v_season) r on r.region_id = s.region_id and r.place = 1
  )
  select profile_id, v_season, kind, place::smallint, region_id from ranked where place <= 3;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$ language plpgsql security definer set search_path = public;

-- Classificação para o prêmio: só quem pagou a taxa do mês. DESLIGADO: não é
-- chamada pelo app e só o service role executa.
create or replace function rank_prize_standings(p_season date)
returns table (profile_id uuid, points integer, place integer) as $$
  select s.profile_id, s.points,
    (rank() over (order by s.points desc, s.active_days desc, s.minutes desc))::integer
  from rank_scores(p_season) s
  join rank_prize_entries e
    on e.profile_id = s.profile_id and e.season = date_trunc('month', p_season::timestamp)::date
  order by 3;
$$ language sql security definer stable set search_path = public;

-- Postgres e Supabase liberam EXECUTE para todos por padrão: fecha tudo e abre só o necessário.
revoke all on function
  rank_join(smallint, text), rank_leave(), rank_start(text, uuid, text), rank_finish(text), rank_cancel(),
  rank_scores(date), rank_region_scores(date), rank_region_board(date), rank_leaderboard(date, smallint),
  rank_close_season(date), rank_prize_standings(date)
from public, anon, authenticated;

grant execute on function
  rank_join(smallint, text), rank_leave(), rank_start(text, uuid, text), rank_finish(text), rank_cancel(),
  rank_region_board(date), rank_leaderboard(date, smallint)
to authenticated;

grant execute on function rank_close_season(date), rank_prize_standings(date) to service_role;
