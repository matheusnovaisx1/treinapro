-- Permite vários administradores. Preserva os responsáveis atuais.
begin;
drop index if exists public.idx_rank_group_members_owner;
create index idx_rank_group_members_owner on public.rank_group_members(group_id) where is_owner;

-- A prévia do convite continua retornando uma linha por grupo.
create or replace function rank_group_preview(p_code text)
returns table (id uuid, name text, kind text, goal_days smallint, owner_name text) as $$
  select case when rank_in_group(g.id) then g.id end, g.name, g.kind, g.goal_days, p.display_name
  from rank_groups g
  join rank_group_members m on m.group_id = g.id and m.is_owner
  join rank_participants p on p.profile_id = m.profile_id
  where g.code = p_code and auth.uid() is not null
  order by m.joined_at, m.id limit 1;
$$ language sql security definer stable set search_path = public;

create or replace function public.rank_group_promote(p_group uuid, p_member uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform 1 from rank_group_members
    where group_id = p_group and profile_id = auth.uid() and is_owner for share;
  if not found then raise exception 'NOT_OWNER'; end if;

  update rank_group_members set is_owner = true
    where group_id = p_group and id = p_member and profile_id <> auth.uid() and not is_owner;
  if not found then raise exception 'INVALID_MEMBER'; end if;
end;
$$;
revoke all on function public.rank_group_promote(uuid,uuid) from public, anon;
grant execute on function public.rank_group_promote(uuid,uuid) to authenticated;
commit;
