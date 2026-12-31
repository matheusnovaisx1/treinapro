-- 047 — Stories de treino nos grupos do ranking, com validade de 24 horas.
begin;

create table if not exists rank_group_stories (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references rank_participants(profile_id) on delete cascade,
  storage_path text not null unique,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours'),
  check (expires_at > created_at and expires_at <= created_at + interval '24 hours')
);

create table if not exists rank_group_story_groups (
  story_id uuid not null references rank_group_stories(id) on delete cascade,
  group_id uuid not null references rank_groups(id) on delete cascade,
  primary key (story_id, group_id)
);

create table if not exists rank_group_story_views (
  story_id uuid not null references rank_group_stories(id) on delete cascade,
  profile_id uuid not null references rank_participants(profile_id) on delete cascade,
  viewed_at timestamptz not null default now(),
  primary key (story_id, profile_id)
);

create table if not exists rank_group_story_comments (
  id uuid primary key default gen_random_uuid(),
  story_id uuid not null references rank_group_stories(id) on delete cascade,
  profile_id uuid not null references rank_participants(profile_id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);

create table if not exists rank_group_story_reactions (
  story_id uuid not null references rank_group_stories(id) on delete cascade,
  profile_id uuid not null references rank_participants(profile_id) on delete cascade,
  emoji text not null check (emoji in ('🔥', '💪', '👏', '❤️', '😍', '🚀')),
  created_at timestamptz not null default now(),
  primary key (story_id, profile_id)
);

create index if not exists idx_rank_group_story_groups_group on rank_group_story_groups(group_id, story_id);
create index if not exists idx_rank_group_story_comments_story on rank_group_story_comments(story_id, created_at);
create index if not exists idx_rank_group_story_reactions_story on rank_group_story_reactions(story_id, created_at);

alter table rank_group_stories enable row level security;
alter table rank_group_story_groups enable row level security;
alter table rank_group_story_views enable row level security;
alter table rank_group_story_comments enable row level security;
alter table rank_group_story_reactions enable row level security;
revoke all on rank_group_stories, rank_group_story_groups, rank_group_story_views,
  rank_group_story_comments, rank_group_story_reactions from anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('rank-group-stories', 'rank-group-stories', false, 20971520, array['image/png'])
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create or replace function rank_group_story_storage_readable(p_path text)
returns boolean as $$
  select auth.uid() is not null and exists (
    select 1
    from rank_group_stories s
    join rank_group_story_groups sg on sg.story_id = s.id
    join rank_group_members m on m.group_id = sg.group_id and m.profile_id = auth.uid()
    where s.storage_path = p_path and s.expires_at > now()
  );
$$ language sql security definer stable set search_path = public;

revoke all on function rank_group_story_storage_readable(text) from public, anon, authenticated;
grant execute on function rank_group_story_storage_readable(text) to authenticated;

drop policy if exists rank_group_story_upload on storage.objects;
create policy rank_group_story_upload on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'rank-group-stories'
    and auth.uid() is not null
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists rank_group_story_read on storage.objects;
create policy rank_group_story_read on storage.objects
  for select to authenticated
  using (
    bucket_id = 'rank-group-stories'
    and public.rank_group_story_storage_readable(name)
  );

drop policy if exists rank_group_story_delete_own on storage.objects;
create policy rank_group_story_delete_own on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'rank-group-stories'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create or replace function rank_group_story_create(p_storage_path text, p_group_ids uuid[])
returns uuid as $$
declare
  v_profile uuid := auth.uid();
  v_story uuid;
  v_group_count integer;
begin
  if v_profile is null then
    raise exception 'NOT_AUTHORIZED';
  end if;
  if p_storage_path is null or (storage.foldername(p_storage_path))[1] is distinct from v_profile::text then
    raise exception 'INVALID_IMAGE';
  end if;
  if coalesce(cardinality(p_group_ids), 0) not between 1 and 10 then
    raise exception 'INVALID_GROUPS';
  end if;
  if not exists (
    select 1 from storage.objects
    where bucket_id = 'rank-group-stories' and name = p_storage_path
  ) then
    raise exception 'IMAGE_NOT_FOUND';
  end if;

  select count(distinct m.group_id)::integer into v_group_count
  from rank_group_members m
  where m.profile_id = v_profile and m.group_id = any(p_group_ids);
  if v_group_count <> cardinality(p_group_ids) then
    raise exception 'NOT_GROUP_MEMBER';
  end if;

  insert into rank_group_stories (profile_id, storage_path, expires_at)
  values (v_profile, p_storage_path, now() + interval '24 hours')
  returning id into v_story;

  insert into rank_group_story_groups (story_id, group_id)
  select v_story, ids.group_id from unnest(p_group_ids) as ids(group_id);

  return v_story;
end;
$$ language plpgsql security definer set search_path = public;

create or replace function rank_group_story_accessible(p_story uuid)
returns boolean as $$
  select auth.uid() is not null and exists (
    select 1
    from rank_group_stories s
    join rank_group_story_groups sg on sg.story_id = s.id
    join rank_group_members m on m.group_id = sg.group_id and m.profile_id = auth.uid()
    where s.id = p_story and s.expires_at > now()
  );
$$ language sql security definer stable set search_path = public;

create or replace function rank_group_stories(p_group uuid)
returns table (
  id uuid,
  storage_path text,
  display_name text,
  created_at timestamptz,
  expires_at timestamptz,
  is_mine boolean,
  is_seen boolean,
  reaction_emojis text[],
  reaction_count integer,
  my_reaction text,
  comment_count integer
) as $$
  select s.id, s.storage_path, p.display_name, s.created_at, s.expires_at,
    s.profile_id = auth.uid(),
    exists (
      select 1 from rank_group_story_views v
      where v.story_id = s.id and v.profile_id = auth.uid()
    ),
    array(
      select r.emoji
      from rank_group_story_reactions r
      where r.story_id = s.id
      order by r.created_at desc, r.profile_id
      limit 2
    ),
    (select count(*)::integer from rank_group_story_reactions r where r.story_id = s.id),
    (select r.emoji from rank_group_story_reactions r where r.story_id = s.id and r.profile_id = auth.uid()),
    (select count(*)::integer from rank_group_story_comments c where c.story_id = s.id)
  from rank_group_story_groups sg
  join rank_group_stories s on s.id = sg.story_id
  join rank_participants p on p.profile_id = s.profile_id
  where sg.group_id = p_group and rank_in_group(p_group) and s.expires_at > now()
  order by s.created_at desc;
$$ language sql security definer stable set search_path = public;

create or replace function rank_group_story_view(p_story uuid)
returns void as $$
begin
  if not rank_group_story_accessible(p_story) then
    raise exception 'STORY_UNAVAILABLE';
  end if;
  insert into rank_group_story_views (story_id, profile_id)
  values (p_story, auth.uid())
  on conflict (story_id, profile_id) do nothing;
end;
$$ language plpgsql security definer set search_path = public;

create or replace function rank_group_story_comments(p_story uuid)
returns table (id uuid, display_name text, body text, created_at timestamptz, is_mine boolean) as $$
begin
  if not rank_group_story_accessible(p_story) then
    raise exception 'STORY_UNAVAILABLE';
  end if;
  return query
  select recent.id, recent.display_name, recent.body, recent.created_at, recent.profile_id = auth.uid()
  from (
    select c.id, p.display_name, c.body, c.created_at, c.profile_id
    from rank_group_story_comments c
    join rank_participants p on p.profile_id = c.profile_id
    where c.story_id = p_story
    order by c.created_at desc
    limit 50
  ) recent
  order by recent.created_at;
end;
$$ language plpgsql security definer stable set search_path = public;

create or replace function rank_group_story_comment(p_story uuid, p_body text)
returns void as $$
declare
  v_body text := btrim(coalesce(p_body, ''));
begin
  if not rank_group_story_accessible(p_story) then
    raise exception 'STORY_UNAVAILABLE';
  end if;
  if char_length(v_body) not between 1 and 500 then
    raise exception 'INVALID_COMMENT';
  end if;
  insert into rank_group_story_comments (story_id, profile_id, body)
  values (p_story, auth.uid(), v_body);
end;
$$ language plpgsql security definer set search_path = public;

create or replace function rank_group_story_reactions(p_story uuid)
returns table (emoji text, amount integer, mine boolean) as $$
begin
  if not rank_group_story_accessible(p_story) then
    raise exception 'STORY_UNAVAILABLE';
  end if;
  return query
  select r.emoji, count(*)::integer, bool_or(r.profile_id = auth.uid())
  from rank_group_story_reactions r
  where r.story_id = p_story
  group by r.emoji
  order by count(*) desc, r.emoji;
end;
$$ language plpgsql security definer stable set search_path = public;

create or replace function rank_group_story_react(p_story uuid, p_emoji text)
returns void as $$
begin
  if not rank_group_story_accessible(p_story) then
    raise exception 'STORY_UNAVAILABLE';
  end if;
  if p_emoji is not null and p_emoji not in ('🔥', '💪', '👏', '❤️', '😍', '🚀') then
    raise exception 'INVALID_REACTION';
  end if;
  if p_emoji is null then
    delete from rank_group_story_reactions where story_id = p_story and profile_id = auth.uid();
    return;
  end if;
  insert into rank_group_story_reactions (story_id, profile_id, emoji)
  values (p_story, auth.uid(), p_emoji)
  on conflict (story_id, profile_id) do update
    set emoji = excluded.emoji, created_at = now();
end;
$$ language plpgsql security definer set search_path = public;

revoke all on function
  rank_group_story_create(text, uuid[]), rank_group_story_accessible(uuid), rank_group_stories(uuid),
  rank_group_story_view(uuid), rank_group_story_comments(uuid), rank_group_story_comment(uuid, text),
  rank_group_story_reactions(uuid), rank_group_story_react(uuid, text)
from public, anon, authenticated;

grant execute on function
  rank_group_story_create(text, uuid[]), rank_group_stories(uuid), rank_group_story_view(uuid),
  rank_group_story_comments(uuid), rank_group_story_comment(uuid, text),
  rank_group_story_reactions(uuid), rank_group_story_react(uuid, text)
to authenticated;

commit;
