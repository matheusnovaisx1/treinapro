-- =========================================================
-- 016 — Rank por região (DF), mapa de calor e medalhas
-- Rode no SQL Editor do Supabase, depois da 015.
--
-- Regra de pontuação (espelhada em src/lib/rank.ts):
--   * dia com pelo menos 20 min de treino = 40 pontos + 1 ponto por minuto,
--     contando até 60 min -> no máximo 100 pontos por dia;
--   * em cada semana (seg-dom) contam os 5 melhores dias -> descansar não custa posição.
--
-- De onde vêm os minutos: só do app de saúde do celular (rank_sync). Não há
-- cronômetro nem digitação. Ver src/lib/health.ts para o que é aceito:
--   * caminhada ou corrida que o próprio celular percebe, sem relógio;
--   * treino de relógio, anel ou cinta, com batimentos medidos durante o treino.
--
-- LIMITE CONHECIDO: quem envia é o app no celular da pessoa, então alguém com
-- conhecimento técnico ainda pode forjar o envio. Antes de haver prêmio, exigir
-- App Attest (iOS) / Play Integrity (Android) e conferir os primeiros colocados.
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
  consent_at timestamptz not null default now(),
  health_consent_at timestamptz -- aceite próprio para dados do app de saúde (dado sensível, LGPD)
);

create table rank_activities (
  id uuid primary key default uuid_generate_v4(),
  profile_id uuid not null references rank_participants(profile_id) on delete cascade,
  region_id smallint not null references rank_regions(id), -- região no momento do envio
  kind text not null check (kind in ('musculacao', 'aerobico')),
  started_at timestamptz not null,
  ended_at timestamptz not null check (ended_at > started_at),
  -- A mesma atividade só vale uma vez, inclusive entre contas: impede usar um
  -- celular ou relógio para pontuar em vários cadastros.
  unique (started_at, ended_at, kind)
);

create index idx_rank_activities_profile_id on rank_activities(profile_id, started_at);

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
alter table rank_activities enable row level security;
alter table rank_medals enable row level security;
alter table rank_closed_seasons enable row level security;
alter table rank_prize_entries enable row level security;

create policy "rank_regions_select" on rank_regions for select to authenticated using (true);
create policy "rank_participants_select_own" on rank_participants for select using (profile_id = auth.uid());
create policy "rank_activities_select_own" on rank_activities for select using (profile_id = auth.uid());
create policy "rank_medals_select_own" on rank_medals for select using (profile_id = auth.uid());
-- rank_closed_seasons e rank_prize_entries: sem policy, só service role.

-- O Supabase concede tudo a anon/authenticated por padrão; aqui fica só leitura.
revoke all on rank_regions, rank_participants, rank_activities, rank_medals,
  rank_closed_seasons, rank_prize_entries from anon, authenticated;
grant select on rank_regions, rank_participants, rank_activities, rank_medals to authenticated;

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
    select 1 from rank_activities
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

-- Sair apaga atividades do rank e medalhas (a exclusão cascateia).
create or replace function rank_leave()
returns void as $$
  delete from rank_participants where profile_id = auth.uid();
$$ language sql security definer set search_path = public;

-- ---------- ENVIO DO APP DE SAÚDE ----------
-- Aceite (ou retirada) do uso dos dados do app de saúde.
create or replace function rank_health_consent(p_accept boolean)
returns void as $$
  update rank_participants
  set health_consent_at = case when p_accept then coalesce(health_consent_at, now()) end
  where profile_id = auth.uid();
$$ language sql security definer set search_path = public;

-- p_items: [{ "kind", "start", "end" }]. Devolve quantas atividades novas entraram.
-- Reenviar é seguro: repetidas são ignoradas, e a pontuação une horários sobrepostos.
create or replace function rank_sync(p_items jsonb)
returns integer as $$
declare
  v_me rank_participants;
  v_count integer;
begin
  select * into v_me from rank_participants where profile_id = auth.uid() for update;
  if v_me.profile_id is null or v_me.health_consent_at is null then return 0; end if;
  if jsonb_array_length(p_items) > 500 then
    raise exception 'TOO_MANY_ITEMS: envie até 500 atividades por vez';
  end if;

  insert into rank_activities (profile_id, region_id, kind, started_at, ended_at)
  select v_me.profile_id, v_me.region_id, i.kind, i.start, i."end"
  from jsonb_to_recordset(p_items) as i(kind text, start timestamptz, "end" timestamptz)
  where i.kind in ('musculacao', 'aerobico')
    and i."end" > i.start
    and i."end" <= i.start + interval '6 hours'
    and i."end" <= now()
    and i.start >= now() - interval '8 days'
    and i.start >= v_me.consent_at -- nada de antes de entrar no rank
    and not exists (
      select 1 from rank_closed_seasons c
      where c.season = date_trunc('month', i.start at time zone 'America/Sao_Paulo')::date
    )
    -- caminhada ainda crescendo tem fim diferente a cada envio; o início denuncia a cópia
    and not exists (
      select 1 from rank_activities o
      where o.started_at = i.start and o.kind = i.kind and o.profile_id <> v_me.profile_id
    )
  on conflict do nothing;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$ language plpgsql security definer set search_path = public;

-- ---------- PONTUAÇÃO (interna) ----------
create or replace function rank_minutes(p_periods tstzmultirange)
returns integer as $$
  select coalesce(floor(sum(extract(epoch from upper(r) - lower(r))) / 60), 0)::integer
  from unnest(p_periods) r;
$$ language sql immutable set search_path = public;

create or replace function rank_scores(p_season date)
returns table (
  profile_id uuid, region_id smallint, points integer, active_days integer,
  minutes integer, aerobic_minutes integer, strength_minutes integer
) as $$
  -- range_agg une horários sobrepostos: relógio e celular registrando a mesma
  -- corrida contam uma vez só.
  with activity as (
    select a.profile_id, a.region_id, a.kind,
      (a.started_at at time zone 'America/Sao_Paulo')::date as day,
      tstzrange(a.started_at, a.ended_at) as period
    from rank_activities a
    where a.started_at >= date_trunc('month', p_season::timestamp) at time zone 'America/Sao_Paulo'
      and a.started_at < (date_trunc('month', p_season::timestamp) + interval '1 month') at time zone 'America/Sao_Paulo'
  ), daily as (
    select profile_id, region_id, day,
      rank_minutes(range_agg(period)) as total,
      rank_minutes(range_agg(period) filter (where kind = 'aerobico')) as aerobic,
      rank_minutes(range_agg(period) filter (where kind = 'musculacao')) as strength
    from activity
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
-- in_prize marca quem pagou a taxa do mês; p_prize_only refaz as posições só entre eles.
-- Em região com menos de 5 participantes, a pessoa só vê a própria linha.
create or replace function rank_leaderboard(
  p_season date, p_region_id smallint default null, p_prize_only boolean default false
)
returns table (
  display_name text, points integer, active_days integer, minutes integer, place integer, is_me boolean, in_prize boolean
) as $$
  with entries as (
    select s.*, e.profile_id is not null as in_prize
    from rank_scores(p_season) s
    left join rank_prize_entries e
      on e.profile_id = s.profile_id and e.season = date_trunc('month', p_season::timestamp)::date
    where p_region_id is null or s.region_id = p_region_id
  ), board as (
    select x.*, (rank() over (order by x.points desc, x.active_days desc, x.minutes desc))::integer as pos,
      (select count(*) from entries) as total
    from entries x
    where not p_prize_only or x.in_prize
  )
  select p.display_name, b.points, b.active_days, b.minutes, b.pos, b.profile_id = auth.uid(), b.in_prize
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
  rank_join(smallint, text), rank_leave(), rank_health_consent(boolean), rank_sync(jsonb),
  rank_minutes(tstzmultirange), rank_scores(date), rank_region_scores(date), rank_region_board(date), rank_leaderboard(date, smallint, boolean),
  rank_close_season(date), rank_prize_standings(date)
from public, anon, authenticated;

grant execute on function
  rank_join(smallint, text), rank_leave(), rank_health_consent(boolean), rank_sync(jsonb),
  rank_region_board(date), rank_leaderboard(date, smallint, boolean)
to authenticated;

grant execute on function rank_close_season(date), rank_prize_standings(date) to service_role;
