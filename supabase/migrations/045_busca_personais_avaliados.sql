-- Aplicar após 044. Ordenar antes do limite para incluir os melhores de toda a busca.
begin;
create or replace function public.personal_search_rated(p_query text default '', p_region_id integer default null)
returns table (
  id uuid, display_name text, cref text, about text, region_ids smallint[], online boolean,
  avatar_url text, rating numeric, reviews integer
) language sql stable security definer set search_path = public as $$
  with search as (select lower(btrim(coalesce(p_query, ''))) as term)
  select l.profile_id, l.display_name, l.cref, l.about, l.region_ids, l.online,
    coalesce(p.avatar_url, p.brand_logo_url), stars.mean, stars.n
  from personal_listings l
  join profiles p on p.id = l.profile_id
  cross join search
  cross join lateral (
    select case when count(*) >= 3 then round(avg(t.stars), 1) end as mean, count(*)::integer as n
    from personal_ratings t where t.personal_id = l.profile_id
  ) stars
  where is_solo_student()
    and (p_region_id is null or p_region_id = any(l.region_ids) or l.online)
    and (term = '' or strpos(lower(l.display_name), term) > 0 or strpos(lower(l.cref), term) > 0)
  order by
    case when term = '' then stars.mean end desc nulls last,
    case when term = '' then stars.n end desc,
    coalesce(p_region_id = any(l.region_ids), false) desc,
    md5(l.profile_id::text || (now() at time zone 'America/Sao_Paulo')::date::text)
  limit 60;
$$;
revoke all on function public.personal_search_rated(text,integer) from public, anon, authenticated;
grant execute on function public.personal_search_rated(text,integer) to authenticated;
commit;
