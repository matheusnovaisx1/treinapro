-- =========================================================
-- 046 — Torcida: reagir ao treino de um amigo
-- Rode no SQL Editor do Supabase, depois da 045 e ANTES de publicar o site.
-- Pode ser rodada de novo, e a versão anterior do site continua funcionando.
-- =========================================================
begin;

-- Avisos de torcida no celular: a pessoa pode desligar, e chega no máximo um por hora.
alter table rank_participants
  add column if not exists cheer_alerts boolean not null default true,
  add column if not exists cheer_pushed_at timestamptz;

-- Uma reação por dia de treino do amigo. Some junto com a amizade.
create table if not exists rank_cheers (
  id uuid primary key default gen_random_uuid(),
  friendship_id uuid not null references rank_friendships(id) on delete cascade,
  sender_id uuid not null references rank_participants(profile_id) on delete cascade,
  recipient_id uuid not null references rank_participants(profile_id) on delete cascade,
  day date not null, -- dia do treino, em Brasília
  kind text not null check (kind in ('fogo', 'forca', 'palmas', 'foguete')),
  created_at timestamptz not null default now(),
  seen_at timestamptz,
  unique (sender_id, recipient_id, day)
);
create index if not exists idx_rank_cheers_recipient on rank_cheers(recipient_id, created_at);
create index if not exists idx_rank_cheers_friendship on rank_cheers(friendship_id);

-- Sem policy e sem grant: o app só chega aqui pelas funções abaixo.
alter table rank_cheers enable row level security;
revoke all on rank_cheers from anon, authenticated;

-- O último dia que valeu ponto de cada amigo, na última semana, e a minha reação a ele.
-- O id é o da amizade, não o da pessoa. Não diz o tipo nem o horário do treino.
create or replace function rank_friends_recent()
returns table (id uuid, display_name text, photo text, profile_code uuid, day date, minutes integer, my_kind text) as $$
  with today as (
    select (now() at time zone 'America/Sao_Paulo')::date as d
  ), friends as (
    select f.id, case when f.requester_id = auth.uid() then f.addressee_id else f.requester_id end as friend_id
    from rank_friendships f
    where auth.uid() in (f.requester_id, f.addressee_id) and f.accepted_at is not null
  ), latest as (
    select distinct on (x.profile_id) x.profile_id, x.day, x.total
    from (
      -- Quem mudou de região no mesmo dia tem duas linhas: soma as duas.
      select r.profile_id, r.day, sum(r.total)::integer as total
      from today, rank_daily(today.d - 6, today.d + 1, true) r
      where r.profile_id in (select friend_id from friends)
      group by 1, 2
    ) x
    where x.total >= 20
    order by x.profile_id, x.day desc
  )
  select f.id, p.display_name, rank_photo(p.show_photo, a.photo_name), p.profile_code, l.day, l.total, c.kind
  from friends f
  join latest l on l.profile_id = f.friend_id
  join rank_participants p on p.profile_id = f.friend_id
  join profiles a on a.id = f.friend_id
  left join rank_cheers c on c.sender_id = auth.uid() and c.recipient_id = f.friend_id and c.day = l.day
  order by l.day desc, p.display_name, f.id;
$$ language sql security definer stable set search_path = public;

-- Reagir, trocar a reação ou tirar (p_kind nulo). Devolve o id da reação, ou nulo se tirou.
create or replace function rank_cheer(p_friendship uuid, p_day date, p_kind text)
returns uuid as $$
declare
  v_friend uuid;
  v_today date := (now() at time zone 'America/Sao_Paulo')::date;
  v_id uuid;
begin
  select case when f.requester_id = auth.uid() then f.addressee_id else f.requester_id end into v_friend
  from rank_friendships f
  where f.id = p_friendship and auth.uid() in (f.requester_id, f.addressee_id) and f.accepted_at is not null;
  if v_friend is null then
    raise exception 'NOT_FRIENDS: só dá para torcer por amigos';
  end if;

  if p_kind is null then
    delete from rank_cheers where sender_id = auth.uid() and recipient_id = v_friend and day = p_day;
    return null;
  end if;

  if p_day is null or p_day > v_today or p_day < v_today - 6 or coalesce((
    select sum(r.total) from rank_daily(p_day, p_day + 1, true) r where r.profile_id = v_friend
  ), 0) < 20 then
    raise exception 'NO_WORKOUT: não há treino deste amigo neste dia';
  end if;

  -- Trocar o emoji não avisa de novo: created_at e seen_at ficam como estavam.
  insert into rank_cheers (friendship_id, sender_id, recipient_id, day, kind)
  values (p_friendship, auth.uid(), v_friend, p_day, p_kind)
  on conflict (sender_id, recipient_id, day) do update set kind = excluded.kind
  returning id into v_id;
  return v_id;
end;
$$ language plpgsql security definer set search_path = public;

-- Quem torceu por mim nos últimos 7 dias, do mais novo para o mais antigo.
create or replace function rank_cheers_mine()
returns table (id uuid, display_name text, photo text, day date, kind text, seen boolean) as $$
  select c.id, p.display_name, rank_photo(p.show_photo, a.photo_name), c.day, c.kind, c.seen_at is not null
  from rank_cheers c
  join rank_participants p on p.profile_id = c.sender_id
  join profiles a on a.id = c.sender_id
  where c.recipient_id = auth.uid() and c.created_at > now() - interval '7 days'
  order by c.created_at desc, c.id
  limit 100;
$$ language sql security definer stable set search_path = public;

-- Só as que a tela mostrou: a que chegar no meio do caminho continua nova.
create or replace function rank_cheers_seen(p_ids uuid[])
returns void as $$
  update rank_cheers set seen_at = now()
  where recipient_id = auth.uid() and seen_at is null and id = any(p_ids);
$$ language sql security definer set search_path = public;

create or replace function rank_set_cheer_alerts(p_on boolean)
returns void as $$
  update rank_participants set cheer_alerts = coalesce(p_on, true) where profile_id = auth.uid();
$$ language sql security definer set search_path = public;

-- Quem deve receber agora, no celular, o aviso desta reação. Reserva o envio: no
-- máximo um por hora para cada pessoa, e só entre 8h e 21h de Brasília.
create or replace function rank_claim_cheer_push(p_actor uuid, p_cheer uuid)
returns table (recipient_id uuid, actor_name text, day date) as $$
begin
  if extract(hour from now() at time zone 'America/Sao_Paulo') not between 8 and 20 then return; end if;

  return query
  with cheer as (
    select c.recipient_id as target, c.day as trained
    from rank_cheers c
    where c.id = p_cheer and c.sender_id = p_actor and c.seen_at is null
      and c.created_at > now() - interval '5 minutes'
  ), due as (
    update rank_participants p set cheer_pushed_at = now()
    from cheer
    where p.profile_id = cheer.target and p.cheer_alerts
      and (p.cheer_pushed_at is null or p.cheer_pushed_at < now() - interval '1 hour')
    returning p.profile_id, cheer.trained
  )
  select due.profile_id, n.display_name, due.trained
  from due join rank_participants n on n.profile_id = p_actor;
end;
$$ language plpgsql security definer set search_path = public;

revoke all on function
  rank_friends_recent(), rank_cheer(uuid, date, text), rank_cheers_mine(), rank_cheers_seen(uuid[]),
  rank_set_cheer_alerts(boolean), rank_claim_cheer_push(uuid, uuid)
from public, anon, authenticated;

grant execute on function
  rank_friends_recent(), rank_cheer(uuid, date, text), rank_cheers_mine(), rank_cheers_seen(uuid[]),
  rank_set_cheer_alerts(boolean)
to authenticated;

grant execute on function rank_claim_cheer_push(uuid, uuid) to service_role;

commit;
