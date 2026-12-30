-- =========================================================
-- 023 — Rank: grupos (academia, trabalho, família) com meta da semana
-- Rode no SQL Editor do Supabase, depois da 022 e ANTES de publicar o site.
-- Só acrescenta tabelas e funções: a versão anterior do site continua funcionando.
-- =========================================================

-- Como funciona:
--   * só entra quem recebe o link do grupo e aceita; não há busca de grupos;
--   * só quem está no grupo vê a lista de pessoas, os pontos e a meta;
--   * a meta é "cada um treina N dias na semana" (seg-dom, Brasília). O grupo soma
--     os dias de todos, até 5 por pessoa: quem treina a mais cobre quem faltou.
--     Dia que vale é o mesmo do rank: 20 minutos ou mais.
create table rank_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 40),
  kind text not null check (kind in ('academia', 'trabalho', 'familia', 'amigos')),
  code text not null unique default left(replace(gen_random_uuid()::text, '-', ''), 12),
  goal_days smallint not null check (goal_days between 1 and 5),
  -- Trocar a meta vale a partir de goal_week (segunda-feira). A anterior fica
  -- guardada para o resultado da semana passada não mudar depois.
  goal_week date not null,
  prev_goal_days smallint check (prev_goal_days between 1 and 5),
  created_at timestamptz not null default now()
);

create table rank_group_members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references rank_groups(id) on delete cascade,
  profile_id uuid not null references rank_participants(profile_id) on delete cascade,
  is_owner boolean not null default false,
  joined_at timestamptz not null default now(),
  unique (group_id, profile_id)
);

create index idx_rank_group_members_profile on rank_group_members(profile_id);
create unique index idx_rank_group_members_owner on rank_group_members(group_id) where is_owner;

-- Sem policy e sem grant: o app só chega aqui pelas funções abaixo.
alter table rank_groups enable row level security;
alter table rank_group_members enable row level security;
revoke all on rank_groups, rank_group_members from anon, authenticated;

-- Quando alguém sai, é removido, deixa o rank ou exclui a conta: se era quem
-- cuidava do grupo, passa para quem está há mais tempo; grupo vazio é apagado.
create or replace function rank_group_member_gone()
returns trigger as $$
begin
  perform 1 from rank_groups where id = old.group_id for update;
  if not found then return null; end if; -- o grupo inteiro está sendo apagado

  if not exists (select 1 from rank_group_members where group_id = old.group_id) then
    delete from rank_groups where id = old.group_id;
  elsif not exists (select 1 from rank_group_members where group_id = old.group_id and is_owner) then
    update rank_group_members set is_owner = true
    where id = (select id from rank_group_members where group_id = old.group_id order by joined_at, id limit 1);
  end if;
  return null;
end;
$$ language plpgsql security definer set search_path = public;

create trigger trg_rank_group_member_gone
  after delete on rank_group_members
  for each row execute function rank_group_member_gone();

-- ---------- INTERNAS ----------
create or replace function rank_this_week()
returns date as $$
  select date_trunc('week', now() at time zone 'America/Sao_Paulo')::date;
$$ language sql stable set search_path = public;

create or replace function rank_in_group(p_group uuid, p_owner boolean default false)
returns boolean as $$
  select exists (
    select 1 from rank_group_members
    where group_id = p_group and profile_id = auth.uid() and (is_owner or not p_owner)
  );
$$ language sql security definer stable set search_path = public;

-- A semana de cada pessoa em cada grupo pedido: dias que valeram, pontos (5
-- melhores dias) e a parte dela na meta. Quem entra no meio da semana só deve
-- os dias que ainda cabem nela.
create or replace function rank_group_week(p_groups uuid[], p_week date)
returns table (
  group_id uuid, member_id uuid, profile_id uuid, days integer, points integer,
  minutes integer, goal integer, manual boolean
) as $$
  with scored as (
    select d.profile_id, least(d.total, 60) as minutes, d.manual,
      row_number() over (partition by d.profile_id order by d.total desc, d.day) as pos
    from rank_daily(p_week, p_week + 7, true) d where d.total >= 20
  ), weekly as (
    select s.profile_id, count(*)::integer as days, sum(s.minutes)::integer as minutes,
      (sum(40 + s.minutes) filter (where s.pos <= 5))::integer as points, bool_or(s.manual) as manual
    from scored s group by s.profile_id
  )
  select m.group_id, m.id, m.profile_id, coalesce(w.days, 0), coalesce(w.points, 0), coalesce(w.minutes, 0),
    least(
      case when g.goal_week > p_week then coalesce(g.prev_goal_days, g.goal_days) else g.goal_days end,
      p_week + 7 - (m.joined_at at time zone 'America/Sao_Paulo')::date
    )::integer,
    coalesce(w.manual, false)
  from rank_group_members m
  join rank_groups g on g.id = m.group_id
  left join weekly w on w.profile_id = m.profile_id
  where m.group_id = any(p_groups)
    and (m.joined_at at time zone 'America/Sao_Paulo')::date < p_week + 7;
$$ language sql security definer stable set search_path = public;

-- ---------- CRIAR E CUIDAR ----------
create or replace function rank_group_create(p_name text, p_kind text, p_goal integer)
returns uuid as $$
declare
  v_id uuid;
begin
  -- A trava na própria linha impede passar do limite com dois envios juntos.
  perform 1 from rank_participants where profile_id = auth.uid() for update;
  if not found then
    raise exception 'NOT_PARTICIPANT: entre no rank primeiro';
  end if;
  if (select count(*) from rank_group_members where profile_id = auth.uid()) >= 10 then
    raise exception 'TOO_MANY_GROUPS: limite de 10 grupos';
  end if;

  insert into rank_groups (name, kind, goal_days, goal_week)
  values (regexp_replace(btrim(p_name), '\s+', ' ', 'g'), p_kind, p_goal, rank_this_week())
  returning id into v_id;
  insert into rank_group_members (group_id, profile_id, is_owner) values (v_id, auth.uid(), true);
  return v_id;
end;
$$ language plpgsql security definer set search_path = public;

create or replace function rank_group_update(p_group uuid, p_name text, p_kind text, p_goal integer)
returns void as $$
begin
  if not rank_in_group(p_group, true) then
    raise exception 'NOT_OWNER: só quem cuida do grupo pode mudar';
  end if;
  update rank_groups g
  set name = regexp_replace(btrim(p_name), '\s+', ' ', 'g'),
    kind = p_kind,
    prev_goal_days = case when g.goal_days <> p_goal and g.goal_week < rank_this_week() then g.goal_days else g.prev_goal_days end,
    goal_week = case when g.goal_days <> p_goal then rank_this_week() else g.goal_week end,
    goal_days = p_goal
  where g.id = p_group;
end;
$$ language plpgsql security definer set search_path = public;

create or replace function rank_group_delete(p_group uuid)
returns void as $$
begin
  if not rank_in_group(p_group, true) then
    raise exception 'NOT_OWNER: só quem cuida do grupo pode apagar';
  end if;
  delete from rank_groups where id = p_group;
end;
$$ language plpgsql security definer set search_path = public;

-- Código do convite. Todo membro pode convidar; só quem cuida do grupo troca o código.
create or replace function rank_group_code(p_group uuid, p_renew boolean default false)
returns text as $$
begin
  if not rank_in_group(p_group, p_renew) then return null; end if;
  if p_renew then
    update rank_groups set code = left(replace(gen_random_uuid()::text, '-', ''), 12) where id = p_group;
  end if;
  return (select code from rank_groups where id = p_group);
end;
$$ language plpgsql security definer set search_path = public;

-- Tirar alguém também troca o código, senão a pessoa voltaria pelo mesmo link.
create or replace function rank_group_remove(p_member uuid)
returns void as $$
declare
  v_group uuid;
begin
  select group_id into v_group from rank_group_members where id = p_member and profile_id <> auth.uid();
  if v_group is null or not rank_in_group(v_group, true) then
    raise exception 'NOT_OWNER: só quem cuida do grupo pode tirar alguém';
  end if;
  delete from rank_group_members where id = p_member;
  perform rank_group_code(v_group, true);
end;
$$ language plpgsql security definer set search_path = public;

-- ---------- CONVITE E SAÍDA ----------
-- O que o convidado vê antes de aceitar: nome, meta e quem cuida. Nunca a lista
-- de pessoas. O id só vem para quem já está no grupo.
create or replace function rank_group_preview(p_code text)
returns table (id uuid, name text, kind text, goal_days smallint, owner_name text) as $$
  select case when rank_in_group(g.id) then g.id end, g.name, g.kind, g.goal_days, p.display_name
  from rank_groups g
  join rank_group_members m on m.group_id = g.id and m.is_owner
  join rank_participants p on p.profile_id = m.profile_id
  where g.code = p_code and auth.uid() is not null;
$$ language sql security definer stable set search_path = public;

create or replace function rank_group_join(p_code text)
returns uuid as $$
declare
  v_group uuid;
begin
  perform 1 from rank_participants where profile_id = auth.uid() for update;
  if not found then
    raise exception 'NOT_PARTICIPANT: entre no rank primeiro';
  end if;
  select id into v_group from rank_groups where code = p_code for update;
  if v_group is null then
    raise exception 'INVALID_CODE: este link não vale';
  end if;
  if rank_in_group(v_group) then return v_group; end if;
  if (select count(*) from rank_group_members where profile_id = auth.uid()) >= 10 then
    raise exception 'TOO_MANY_GROUPS: limite de 10 grupos';
  end if;
  if (select count(*) from rank_group_members where group_id = v_group) >= 100 then
    raise exception 'GROUP_FULL: limite de 100 pessoas';
  end if;
  insert into rank_group_members (group_id, profile_id) values (v_group, auth.uid());
  return v_group;
end;
$$ language plpgsql security definer set search_path = public;

create or replace function rank_group_leave(p_group uuid)
returns void as $$
  delete from rank_group_members where group_id = p_group and profile_id = auth.uid();
$$ language sql security definer set search_path = public;

-- ---------- LEITURA ----------
-- Meus grupos, com o andamento da semana.
create or replace function rank_groups_mine()
returns table (
  id uuid, name text, kind text, goal_days smallint, is_owner boolean, members integer,
  my_days integer, my_goal integer, team_days integer, team_goal integer
) as $$
  with mine as (
    select m.group_id, m.is_owner from rank_group_members m where m.profile_id = auth.uid()
  )
  select g.id, g.name, g.kind, g.goal_days, mine.is_owner, count(*)::integer,
    (max(w.days) filter (where w.profile_id = auth.uid()))::integer,
    (max(w.goal) filter (where w.profile_id = auth.uid()))::integer,
    sum(least(w.days, 5))::integer, sum(w.goal)::integer
  from mine
  join rank_groups g on g.id = mine.group_id
  join rank_group_week(array(select group_id from mine), rank_this_week()) w on w.group_id = g.id
  group by g.id, mine.is_owner
  order by g.name, g.id;
$$ language sql security definer stable set search_path = public;

-- Placar do grupo: da semana ou do mês (p_month). Quem ainda não pontuou aparece com zero.
create or replace function rank_group_rows(p_group uuid, p_month boolean default false)
returns table (
  n integer, total integer, display_name text, points integer, active_days integer,
  minutes integer, place integer, is_me boolean, in_prize boolean, manual boolean
) as $$
  with entries as (
    select w.profile_id, w.points, w.days as active_days, w.minutes, w.manual
    from rank_group_week(array[p_group], rank_this_week()) w
    where not p_month
    union all
    select m.profile_id, coalesce(s.points, 0), coalesce(s.active_days, 0), coalesce(s.minutes, 0), coalesce(s.manual, false)
    from rank_group_members m
    left join rank_scores_of((now() at time zone 'America/Sao_Paulo')::date, true) s on s.profile_id = m.profile_id
    where p_month and m.group_id = p_group
  )
  select
    (row_number() over (order by x.points desc, x.active_days desc, x.minutes desc, p.display_name, x.profile_id))::integer,
    (count(*) over ())::integer, p.display_name, x.points, x.active_days, x.minutes,
    (rank() over (order by x.points desc, x.active_days desc, x.minutes desc))::integer,
    x.profile_id = auth.uid(), false, x.manual
  from entries x
  join rank_participants p on p.profile_id = x.profile_id
  where rank_in_group(p_group)
  order by 1;
$$ language sql security definer stable set search_path = public;

-- Quem está no grupo e como vai na meta. O id é o da participação, não o da pessoa.
create or replace function rank_group_members_list(p_group uuid)
returns table (id uuid, display_name text, is_owner boolean, is_me boolean, days integer, goal integer) as $$
  select m.id, p.display_name, m.is_owner, m.profile_id = auth.uid(), w.days, w.goal
  from rank_group_week(array[p_group], rank_this_week()) w
  join rank_group_members m on m.id = w.member_id
  join rank_participants p on p.profile_id = m.profile_id
  where rank_in_group(p_group)
  order by p.display_name, m.id;
$$ language sql security definer stable set search_path = public;

-- Como foi a semana passada, para quem já estava no grupo. Sem linha = não havia grupo.
create or replace function rank_group_last_week(p_group uuid)
returns table (team_days integer, team_goal integer, best_name text, best_points integer) as $$
  with w as (
    select x.*, p.display_name from rank_group_week(array[p_group], rank_this_week() - 7) x
    join rank_participants p on p.profile_id = x.profile_id
    where rank_in_group(p_group)
  ), best as (
    select display_name, points from w where points > 0
    order by points desc, days desc, minutes desc, display_name limit 1
  )
  select sum(least(w.days, 5))::integer, sum(w.goal)::integer,
    (select display_name from best), (select points from best)
  from w having count(*) > 0;
$$ language sql security definer stable set search_path = public;

-- ---------- PERMISSÕES ----------
revoke all on function
  rank_group_member_gone(), rank_this_week(), rank_in_group(uuid, boolean), rank_group_week(uuid[], date),
  rank_group_create(text, text, integer), rank_group_update(uuid, text, text, integer), rank_group_delete(uuid),
  rank_group_code(uuid, boolean), rank_group_remove(uuid), rank_group_preview(text), rank_group_join(text),
  rank_group_leave(uuid), rank_groups_mine(), rank_group_rows(uuid, boolean), rank_group_members_list(uuid),
  rank_group_last_week(uuid)
from public, anon, authenticated;

grant execute on function
  rank_group_create(text, text, integer), rank_group_update(uuid, text, text, integer), rank_group_delete(uuid),
  rank_group_code(uuid, boolean), rank_group_remove(uuid), rank_group_preview(text), rank_group_join(text),
  rank_group_leave(uuid), rank_groups_mine(), rank_group_rows(uuid, boolean), rank_group_members_list(uuid),
  rank_group_last_week(uuid)
to authenticated;
