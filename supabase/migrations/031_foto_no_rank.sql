-- =========================================================
-- 031 — Foto da conta, com a escolha de mostrar ou não no rank
-- Rode no SQL Editor do Supabase, depois da 030 e ANTES de publicar o site.
-- Pode ser rodada de novo, e a versão anterior do site continua funcionando.
-- =========================================================
begin;

-- Arquivo da foto no bucket profile-photos. Só o servidor grava (ver migration 015),
-- então o rank nunca mostra um endereço de imagem escolhido pela própria pessoa.
alter table profiles add column if not exists photo_name text;

-- Desligado até a pessoa ligar. Sair do rank volta ao padrão.
alter table rank_participants add column if not exists show_photo boolean not null default false;

-- Sem policy: só o servidor grava, e ninguém lista. O nome do arquivo é sorteado e
-- não leva o id da conta; quem recebe o nome consegue abrir a foto.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('profile-photos', 'profile-photos', true, 1048576, array['image/jpeg'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Mostrar ou esconder a própria foto no rank.
create or replace function rank_set_photo(p_on boolean)
returns void as $$
  update rank_participants set show_photo = coalesce(p_on, false) where profile_id = auth.uid();
$$ language sql security definer set search_path = public;

-- ---------- LISTAS E PERFIL ----------
-- Iguais às da migration 030, com a coluna photo no fim: nula se a pessoa não
-- colocou foto ou não quis mostrar. O Postgres exige apagar a função antes.
drop function if exists rank_board_rows(date, smallint, boolean, integer, integer);
create or replace function rank_board_rows(
  p_season date, p_region_id smallint default null, p_prize_only boolean default false,
  p_offset integer default 0, p_limit integer default 50
)
returns table (
  n integer, total integer, display_name text, points integer, active_days integer,
  minutes integer, place integer, is_me boolean, in_prize boolean, manual boolean, profile_code uuid, photo text
) as $$
  with entries as (
    select s.*, e.profile_id is not null as in_prize
    from rank_scores_of(p_season, not p_prize_only) s
    left join rank_prize_entries e
      on e.profile_id = s.profile_id and e.season = date_trunc('month', p_season::timestamp)::date
    where p_region_id is null or s.region_id = p_region_id
  ), board as (
    select x.*, p.display_name, p.profile_code, case when p.show_photo then a.photo_name end as photo,
      (rank() over (order by x.points desc, x.active_days desc, x.minutes desc))::integer as pos,
      (row_number() over (order by x.points desc, x.active_days desc, x.minutes desc, p.display_name, x.profile_id))::integer as line,
      (count(*) over ())::integer as lines,
      -- Região com menos de 5 participantes não é divulgada: cada um só vê a si.
      p_region_id is null or (select count(*) from entries) >= 5 as open
    from entries x
    join rank_participants p on p.profile_id = x.profile_id
    join profiles a on a.id = x.profile_id
    where not p_prize_only or x.in_prize
  ), me as (
    select b.line, (select max(a.line) from board a where a.points > b.points) as rival
    from board b where b.profile_id = auth.uid()
  )
  select case when b.open then b.line else 1 end, case when b.open then b.lines else 1 end,
    b.display_name, b.points, b.active_days, b.minutes, b.pos, b.profile_id = auth.uid(), b.in_prize, b.manual, b.profile_code, b.photo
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

drop function if exists rank_friends_rows(date);
create or replace function rank_friends_rows(p_season date)
returns table (
  n integer, total integer, display_name text, points integer, active_days integer,
  minutes integer, place integer, is_me boolean, in_prize boolean, manual boolean, profile_code uuid, photo text
) as $$
  with people as (
    select auth.uid() as id
    union
    select case when f.requester_id = auth.uid() then f.addressee_id else f.requester_id end
    from rank_friendships f
    where auth.uid() in (f.requester_id, f.addressee_id) and f.accepted_at is not null
  ), entries as (
    select p.profile_id, p.profile_code, p.display_name, coalesce(s.points, 0) as points,
      coalesce(s.active_days, 0) as active_days, coalesce(s.minutes, 0) as minutes, e.profile_id is not null as in_prize,
      coalesce(s.manual, false) as manual, case when p.show_photo then a.photo_name end as photo
    from people
    join rank_participants p on p.profile_id = people.id
    join profiles a on a.id = p.profile_id
    left join rank_scores_of(p_season, true) s on s.profile_id = p.profile_id
    left join rank_prize_entries e
      on e.profile_id = p.profile_id and e.season = date_trunc('month', p_season::timestamp)::date
  )
  select
    (row_number() over (order by x.points desc, x.active_days desc, x.minutes desc, x.display_name, x.profile_id))::integer,
    (count(*) over ())::integer, x.display_name, x.points, x.active_days, x.minutes,
    (rank() over (order by x.points desc, x.active_days desc, x.minutes desc))::integer,
    x.profile_id = auth.uid(), x.in_prize, x.manual, x.profile_code, x.photo
  from entries x
  order by 1;
$$ language sql security definer stable set search_path = public;

drop function if exists rank_group_rows(uuid, boolean);
create or replace function rank_group_rows(p_group uuid, p_month boolean default false)
returns table (
  n integer, total integer, display_name text, points integer, active_days integer,
  minutes integer, place integer, is_me boolean, in_prize boolean, manual boolean, profile_code uuid, photo text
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
    x.profile_id = auth.uid(), false, x.manual, p.profile_code, case when p.show_photo then a.photo_name end
  from entries x
  join rank_participants p on p.profile_id = x.profile_id
  join profiles a on a.id = p.profile_id
  where rank_in_group(p_group)
  order by 1;
$$ language sql security definer stable set search_path = public;

drop function if exists rank_profile(uuid);
create or replace function rank_profile(p_code uuid)
returns table (display_name text, region text, member_since date, active_days integer, is_me boolean, medals jsonb, photo text) as $$
  select p.display_name, r.name,
    date_trunc('month', a.created_at at time zone 'America/Sao_Paulo')::date,
    -- Mesma conta da rank_daily, só para esta pessoa: horário sobreposto conta uma
    -- vez, e o dia vale a partir de 20 minutos.
    (select count(*) from (
      select d.day from (
        select (x.started_at at time zone 'America/Sao_Paulo')::date as day,
          rank_minutes(range_agg(tstzrange(x.started_at, x.ended_at))) as minutes
        from rank_activities x where x.profile_id = p.profile_id group by 1
        union all
        select m.day, m.minutes from rank_manual_activities m
        where m.profile_id = p.profile_id and rank_manual_open()
      ) d group by d.day having sum(d.minutes) >= 20
    ) days)::integer,
    p.profile_id = auth.uid(),
    coalesce((
      select jsonb_agg(jsonb_build_object('season', m.season, 'kind', m.kind, 'place', m.place) order by m.season desc, m.place, m.kind)
      from rank_medals m where m.profile_id = p.profile_id
    ), '[]'::jsonb),
    case when p.show_photo then a.photo_name end
  from rank_participants p
  join rank_regions r on r.id = p.region_id
  join profiles a on a.id = p.profile_id
  where p.profile_code = p_code and auth.uid() is not null;
$$ language sql security definer stable set search_path = public;

revoke all on function
  rank_set_photo(boolean), rank_profile(uuid), rank_board_rows(date, smallint, boolean, integer, integer),
  rank_friends_rows(date), rank_group_rows(uuid, boolean)
from public, anon, authenticated;

grant execute on function
  rank_set_photo(boolean), rank_profile(uuid), rank_board_rows(date, smallint, boolean, integer, integer),
  rank_friends_rows(date), rank_group_rows(uuid, boolean)
to authenticated;

commit;
