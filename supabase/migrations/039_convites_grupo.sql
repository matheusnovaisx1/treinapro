-- Convites internos. Aplicar depois das migrações de grupos e fotos (023 e 036).
begin;
create table if not exists public.rank_group_invites (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references rank_groups(id) on delete cascade,
  sender_member uuid not null references rank_group_members(id) on delete cascade,
  friendship uuid not null references rank_friendships(id) on delete cascade,
  recipient uuid not null references rank_participants(profile_id) on delete cascade,
  unique (group_id, recipient)
);
create index if not exists rank_group_invites_recipient on rank_group_invites(recipient);
alter table rank_group_invites enable row level security;
revoke all on rank_group_invites from public, anon, authenticated;

-- Entrar pelo link também consome o convite. Sair depois não o reativa.
create or replace function rank_group_clear_invite() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from rank_group_invites where group_id = new.group_id and recipient = new.profile_id;
  return new;
end;
$$;
drop trigger if exists clear_group_invite on rank_group_members;
create trigger clear_group_invite after insert on rank_group_members
  for each row execute function rank_group_clear_invite();

create or replace function rank_group_candidates(p_group uuid)
returns table(friendship uuid, display_name text, photo text, pending boolean)
language sql stable security definer set search_path = public as $$
  select f.id, p.display_name, rank_photo(p.show_photo, a.photo_name), i.id is not null
  from rank_friendships f
  join rank_participants p on p.profile_id =
    case when f.requester_id = auth.uid() then f.addressee_id else f.requester_id end
  join profiles a on a.id = p.profile_id
  left join rank_group_invites i on i.group_id = p_group and i.recipient = p.profile_id
  where rank_in_group(p_group) and f.accepted_at is not null
    and auth.uid() in (f.requester_id, f.addressee_id)
    and not exists (select 1 from rank_group_members m where m.group_id = p_group and m.profile_id = p.profile_id)
  order by p.display_name, f.id;
$$;

create or replace function rank_group_invite_friend(p_group uuid, p_friendship uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not rank_in_group(p_group) then raise exception 'NOT_MEMBER'; end if;
  perform 1 from rank_groups where id = p_group for update;
  if (select count(*) from rank_group_members where group_id = p_group) >= 100 then
    raise exception 'GROUP_FULL';
  end if;
  insert into rank_group_invites(group_id, sender_member, friendship, recipient)
  select p_group, m.id, f.id, other.id
  from rank_group_members m
  join rank_friendships f on m.profile_id in (f.requester_id, f.addressee_id)
  cross join lateral (select case when f.requester_id = m.profile_id then f.addressee_id else f.requester_id end as id) other
  where m.group_id = p_group and m.profile_id = auth.uid()
    and f.id = p_friendship and f.accepted_at is not null
    and not exists (select 1 from rank_group_members x where x.group_id = p_group and x.profile_id = other.id)
  on conflict (group_id, recipient) do nothing;
  if not found then raise exception 'INVITE_UNAVAILABLE'; end if;
end;
$$;

create or replace function rank_group_inbox()
returns table(id uuid, name text, sender text, goal_days smallint)
language sql stable security definer set search_path = public as $$
  select i.id, g.name, p.display_name, g.goal_days
  from rank_group_invites i join rank_groups g on g.id = i.group_id
  join rank_group_members m on m.id = i.sender_member
  join rank_participants p on p.profile_id = m.profile_id
  where i.recipient = auth.uid() order by g.name;
$$;

create or replace function rank_group_respond(p_invite uuid, p_accept boolean)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_code text;
begin
  -- Bloquear na mesma ordem que rank_group_join. A entrada consome o convite pelo trigger.
  if p_accept then
    perform 1 from rank_participants where profile_id = auth.uid() for update;
    select g.code into v_code from rank_groups g join rank_group_invites i on i.group_id = g.id
      where i.id = p_invite and i.recipient = auth.uid() for update of g, i;
    if not found then raise exception 'INVITE_UNAVAILABLE'; end if;
    return rank_group_join(v_code);
  end if;
  delete from rank_group_invites where id = p_invite and recipient = auth.uid();
  if not found then raise exception 'INVITE_UNAVAILABLE'; end if;
  return null;
end;
$$;

revoke all on function rank_group_clear_invite(), rank_group_candidates(uuid), rank_group_invite_friend(uuid,uuid),
  rank_group_inbox(), rank_group_respond(uuid,boolean) from public, anon, authenticated;
grant execute on function rank_group_candidates(uuid), rank_group_invite_friend(uuid,uuid),
  rank_group_inbox(), rank_group_respond(uuid,boolean) to authenticated;
commit;
