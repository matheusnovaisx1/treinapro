-- Aplicar após 041. A avaliação individual só é visível ao autor.
begin;
create table if not exists public.personal_ratings (
  personal_id uuid not null references profiles(id) on delete cascade,
  student_id uuid not null references profiles(id) on delete cascade,
  stars smallint not null check (stars between 1 and 5),
  primary key(personal_id, student_id),
  check (personal_id <> student_id)
);
alter table public.personal_ratings enable row level security;
revoke all on public.personal_ratings from public, anon, authenticated;

create or replace function public.personal_rate(p_personal uuid, p_stars integer)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_stars is null or p_stars not between 1 and 5 then raise exception 'INVALID_RATING'; end if;
  perform 1 from profiles p join students s on s.profile_id = p.id and s.personal_id = p.personal_id
    where p.id = auth.uid() and p.role = 'aluno' and p.personal_id = p_personal and s.status = 'active'
    for share of p, s;
  if not found then raise exception 'NOT_LINKED'; end if;
  insert into personal_ratings(personal_id, student_id, stars) values(p_personal, auth.uid(), p_stars)
    on conflict(personal_id,student_id) do update set stars = excluded.stars;
end;
$$;

alter table public.personal_listings add column if not exists main_region smallint references rank_regions(id);
create or replace function public.personal_listing_regions(
  p_display_name text, p_cref text, p_about text, p_region_ids smallint[], p_online boolean, p_main integer
) returns void language plpgsql security definer set search_path = public as $$
begin
  perform personal_listing_save(p_display_name,p_cref,p_about,p_region_ids,p_online);
  update personal_listings set main_region = p_main
    where profile_id = auth.uid() and (p_main is null or p_main = any(region_ids));
  if not found then raise exception 'INVALID_REGION'; end if;
end;
$$;
create or replace function rank_personal_profiles(p_season date)
returns table (
  place integer, total integer, display_name text, slug text, score numeric, students integer, is_mine boolean, manual boolean,
  rating numeric, reviews integer, student_total integer, main_region smallint, regions smallint[], online boolean,
  linked boolean, can_rate boolean, my_stars smallint, contact_id uuid, request_id uuid, declined boolean
) as $$
  with classes as (
    select r.profile_id, r.display_name, count(*)::integer as n, sum(s.points)::numeric as pts, bool_or(s.manual) as manual
    from rank_personal_students(p_season) s
    join rank_personals r on r.profile_id = s.personal_id
    where s.active_days >= 3
      -- quem entrou depois não aparece em mês que já acabou
      and r.consent_at < (date_trunc('month', p_season::timestamp) + interval '1 month') at time zone 'America/Sao_Paulo'
    group by r.profile_id, r.display_name
    having count(*) >= 3
  ), overall as (
    select sum(pts) / sum(n) as mean from classes
  ), scored as (
    select c.*, round((c.pts + 3 * o.mean) / (c.n + 3), 1) as score from classes c cross join overall o
  ), board as (
    select x.*, (rank() over (order by x.score desc, x.n desc))::integer as pos, (count(*) over ())::integer as lines,
      x.profile_id = auth.uid()
        or x.profile_id = (select a.personal_id from profiles a where a.id = auth.uid()) as mine
    from scored x
  )
  select b.pos, b.lines, b.display_name, v.public_slug, b.score, b.n, coalesce(b.mine, false), b.manual,
    stars.mean, stars.n,
    (select count(*)::integer from students st where st.personal_id = b.profile_id and st.status = 'active'),
    case when l.main_region = any(l.region_ids) then l.main_region
         when cardinality(l.region_ids) = 1 then l.region_ids[1] end,
    coalesce(l.region_ids, '{}'::smallint[]), coalesce(l.online, false),
    coalesce(u.personal_id = b.profile_id, false),
    exists(select 1 from students st where st.profile_id = u.id and st.personal_id = b.profile_id
      and st.personal_id = u.personal_id and st.status = 'active' and u.role = 'aluno'),
    stars.mine,
    case when u.personal_id = b.profile_id then b.profile_id when u.role = 'aluno' and u.personal_id is null then l.profile_id end,
    case when c.status <> 'recusado' then c.id end, coalesce(c.status = 'recusado', false)
  from board b
  join profiles u on u.id = auth.uid()
  left join personal_listings l on l.profile_id = b.profile_id
  left join contact_requests c on c.personal_id = b.profile_id and c.student_id = u.id
    and c.created_at >= now() - interval '60 days'
  cross join lateral (
    select round(avg(t.stars),1) as mean, count(*)::integer as n,
      max(t.stars) filter (where t.student_id = u.id) as mine
    from personal_ratings t where t.personal_id = b.profile_id
  ) stars
  left join public_personal_profiles v on v.id = b.profile_id
  where auth.uid() is not null and (b.pos <= 100 or b.mine)
  order by b.pos, b.display_name;
$$ language sql security definer stable set search_path = public;

revoke all on function personal_rate(uuid,integer), personal_listing_regions(text,text,text,smallint[],boolean,integer),
  rank_personal_profiles(date) from public, anon, authenticated;
grant execute on function personal_rate(uuid,integer), personal_listing_regions(text,text,text,smallint[],boolean,integer),
  rank_personal_profiles(date) to authenticated;
commit;
