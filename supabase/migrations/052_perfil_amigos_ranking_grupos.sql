-- 052 — Dados dos amigos no perfil e pontuação nos grupos em comum.
begin;

create or replace function rank_account_friends(p_season date)
returns table (
  friendship_id uuid,
  profile_id uuid,
  display_name text,
  photo text,
  place integer,
  points integer,
  group_id uuid,
  group_name text,
  group_place integer,
  group_points integer
) as $$
  with friends as (
    select
      f.id as friendship_id,
      case when f.requester_id = auth.uid() then f.addressee_id else f.requester_id end as profile_id
    from rank_friendships f
    where auth.uid() in (f.requester_id, f.addressee_id)
      and f.accepted_at is not null
  ), people as (
    select auth.uid() as profile_id
    union
    select f.profile_id from friends f
  ), entries as (
    select
      rp.profile_id,
      rp.display_name,
      rank_photo(rp.show_photo, p.photo_name) as photo,
      coalesce(s.points, 0)::integer as points,
      coalesce(s.active_days, 0)::integer as active_days,
      coalesce(s.minutes, 0)::integer as minutes
    from people
    join rank_participants rp on rp.profile_id = people.profile_id
    join profiles p on p.id = rp.profile_id
    left join rank_scores_of(p_season, true) s on s.profile_id = rp.profile_id
  ), friend_board as (
    select
      entries.*,
      (rank() over (order by points desc, active_days desc, minutes desc))::integer as place
    from entries
  ), shared_groups as (
    select distinct f.profile_id, mine.group_id
    from friends f
    join rank_group_members mine on mine.profile_id = auth.uid()
    join rank_group_members theirs
      on theirs.group_id = mine.group_id and theirs.profile_id = f.profile_id
    join rank_groups g on g.id = mine.group_id
  ), weekly_board as (
    select
      w.group_id,
      w.profile_id,
      w.points,
      (rank() over (
        partition by w.group_id
        order by w.points desc, w.days desc, w.minutes desc
      ))::integer as place
    from rank_group_week(
      array(select distinct group_id from shared_groups),
      rank_this_week()
    ) w
  ), friend_group_rows as (
    select
      shared.profile_id,
      shared.group_id,
      g.name as group_name,
      weekly.place as group_place,
      weekly.points as group_points
    from shared_groups shared
    join weekly_board weekly
      on weekly.group_id = shared.group_id and weekly.profile_id = shared.profile_id
    join rank_groups g on g.id = shared.group_id
  )
  select
    f.friendship_id,
    f.profile_id,
    board.display_name,
    board.photo,
    board.place,
    board.points,
    group_rows.group_id,
    group_rows.group_name,
    group_rows.group_place,
    group_rows.group_points
  from friends f
  join friend_board board on board.profile_id = f.profile_id
  left join friend_group_rows group_rows on group_rows.profile_id = f.profile_id
  order by board.place, board.display_name, group_rows.group_name;
$$ language sql security definer stable set search_path = public;

revoke all on function rank_account_friends(date) from public, anon, authenticated;
grant execute on function rank_account_friends(date) to authenticated;

commit;
