-- Aplicar após a 042, antes de publicar o site. Com uma ou duas avaliações, a média
-- mostraria ao personal a nota de cada aluno: até a terceira, só a quantidade sai do banco.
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
    select case when count(*) >= 3 then round(avg(t.stars),1) end as mean, count(*)::integer as n,
      max(t.stars) filter (where t.student_id = u.id) as mine
    from personal_ratings t where t.personal_id = b.profile_id
  ) stars
  left join public_personal_profiles v on v.id = b.profile_id
  where auth.uid() is not null and (b.pos <= 100 or b.mine)
  order by b.pos, b.display_name;
$$ language sql security definer stable set search_path = public;
