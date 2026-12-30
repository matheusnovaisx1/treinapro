-- =========================================================
-- 019 — Rank: lista completa, amigos e regiões aquecendo
-- Rode no SQL Editor do Supabase, depois da 016 e ANTES de publicar o site.
-- Só acrescenta tabelas e funções: a versão anterior do site continua funcionando.
-- =========================================================

-- ---------- LISTA COMPLETA ----------
-- Mesma regra da rank_leaderboard, agora em partes (até 100 linhas por vez).
-- Na primeira parte vêm também a própria pessoa, as vizinhas e quem ela precisa
-- passar. "n" é a linha na lista (não repete em empate); "total", o tamanho dela.
-- Nunca devolve id, nome real, e-mail ou a região de cada um.
create or replace function rank_board(
  p_season date, p_region_id smallint default null, p_prize_only boolean default false,
  p_offset integer default 0, p_limit integer default 50
)
returns table (
  n integer, total integer, display_name text, points integer, active_days integer,
  minutes integer, place integer, is_me boolean, in_prize boolean
) as $$
  with entries as (
    select s.*, e.profile_id is not null as in_prize
    from rank_scores(p_season) s
    left join rank_prize_entries e
      on e.profile_id = s.profile_id and e.season = date_trunc('month', p_season::timestamp)::date
    where p_region_id is null or s.region_id = p_region_id
  ), board as (
    select x.*, p.display_name,
      (rank() over (order by x.points desc, x.active_days desc, x.minutes desc))::integer as pos,
      (row_number() over (order by x.points desc, x.active_days desc, x.minutes desc, p.display_name, x.profile_id))::integer as line,
      (count(*) over ())::integer as lines,
      -- Região com menos de 5 participantes não é divulgada: cada um só vê a si.
      p_region_id is null or (select count(*) from entries) >= 5 as open
    from entries x
    join rank_participants p on p.profile_id = x.profile_id
    where not p_prize_only or x.in_prize
  ), me as (
    select b.line, (select max(a.line) from board a where a.points > b.points) as rival
    from board b where b.profile_id = auth.uid()
  )
  select case when b.open then b.line else 1 end, case when b.open then b.lines else 1 end,
    b.display_name, b.points, b.active_days, b.minutes, b.pos, b.profile_id = auth.uid(), b.in_prize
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

-- ---------- MAPA ----------
-- Regiões em que alguém já se inscreveu. Diz só "tem gente", nunca quantas pessoas.
create or replace function rank_warm_regions()
returns table (region_id smallint) as $$
  select distinct p.region_id from rank_participants p where auth.uid() is not null;
$$ language sql security definer stable set search_path = public;

-- ---------- AMIGOS ----------
-- Convite por link e aceite dos dois lados. Não há busca por nome nem e-mail.
create table rank_friend_codes (
  profile_id uuid primary key references rank_participants(profile_id) on delete cascade,
  code text not null unique
);

create table rank_friendships (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references rank_participants(profile_id) on delete cascade,
  addressee_id uuid not null references rank_participants(profile_id) on delete cascade,
  created_at timestamptz not null default now(),
  accepted_at timestamptz, -- nulo = pedido esperando resposta
  check (requester_id <> addressee_id)
);

-- Uma linha por dupla, seja quem for que convidou.
create unique index idx_rank_friendships_pair
  on rank_friendships (least(requester_id, addressee_id), greatest(requester_id, addressee_id));
create index idx_rank_friendships_requester on rank_friendships(requester_id);
create index idx_rank_friendships_addressee on rank_friendships(addressee_id);

-- Sem policy e sem grant: o app só chega aqui pelas funções abaixo.
alter table rank_friend_codes enable row level security;
alter table rank_friendships enable row level security;
revoke all on rank_friend_codes, rank_friendships from anon, authenticated;

-- Código do meu link. p_renew troca o código, e o link antigo deixa de valer.
create or replace function rank_friend_code(p_renew boolean default false)
returns text as $$
declare
  v_code text;
begin
  if not exists (select 1 from rank_participants where profile_id = auth.uid()) then return null; end if;
  insert into rank_friend_codes (profile_id, code)
  values (auth.uid(), left(replace(gen_random_uuid()::text, '-', ''), 12))
  on conflict (profile_id) do update
    set code = case when p_renew then excluded.code else rank_friend_codes.code end
  returning code into v_code;
  return v_code;
end;
$$ language plpgsql security definer set search_path = public;

-- De quem é o link, e como estou com essa pessoa: eu | nenhum | enviado | recebido | amigos.
create or replace function rank_friend_preview(p_code text)
returns table (display_name text, status text) as $$
  select p.display_name, case
    when p.profile_id = auth.uid() then 'eu'
    when f.id is null then 'nenhum'
    when f.accepted_at is not null then 'amigos'
    when f.requester_id = auth.uid() then 'enviado'
    else 'recebido' end
  from rank_friend_codes c
  join rank_participants p on p.profile_id = c.profile_id
  left join rank_friendships f
    on (f.requester_id = c.profile_id and f.addressee_id = auth.uid())
    or (f.requester_id = auth.uid() and f.addressee_id = c.profile_id)
  where c.code = p_code and auth.uid() is not null;
$$ language sql security definer stable set search_path = public;

-- Pede amizade ao dono do link. Se ele já tinha pedido antes, vira amizade na hora.
create or replace function rank_friend_request(p_code text)
returns text as $$
declare
  v_other uuid;
begin
  if not exists (select 1 from rank_participants where profile_id = auth.uid()) then
    raise exception 'NOT_PARTICIPANT: entre no rank primeiro';
  end if;
  select profile_id into v_other from rank_friend_codes where code = p_code;
  if v_other is null or v_other = auth.uid() then
    raise exception 'INVALID_CODE: este link não vale';
  end if;

  update rank_friendships set accepted_at = now()
  where requester_id = v_other and addressee_id = auth.uid() and accepted_at is null;

  if exists (
    select 1 from (values (auth.uid()), (v_other)) as x(id)
    where (select count(*) from rank_friendships f where x.id in (f.requester_id, f.addressee_id)) >= 200
  ) and not exists (
    select 1 from rank_friendships f
    where least(f.requester_id, f.addressee_id) = least(auth.uid(), v_other)
      and greatest(f.requester_id, f.addressee_id) = greatest(auth.uid(), v_other)
  ) then
    raise exception 'TOO_MANY_FRIENDS: limite de 200 amigos';
  end if;

  insert into rank_friendships (requester_id, addressee_id) values (auth.uid(), v_other)
  on conflict do nothing;

  return (select status from rank_friend_preview(p_code));
end;
$$ language plpgsql security definer set search_path = public;

-- Só quem recebeu o pedido pode aceitar.
create or replace function rank_friend_accept(p_id uuid)
returns void as $$
  update rank_friendships set accepted_at = now()
  where id = p_id and addressee_id = auth.uid() and accepted_at is null;
$$ language sql security definer set search_path = public;

-- Recusar um pedido, cancelar o que enviei ou desfazer a amizade.
create or replace function rank_friend_remove(p_id uuid)
returns void as $$
  delete from rank_friendships where id = p_id and auth.uid() in (requester_id, addressee_id);
$$ language sql security definer set search_path = public;

-- Meus amigos e pedidos. O id é o da amizade, não o da pessoa.
create or replace function rank_friends()
returns table (id uuid, display_name text, status text) as $$
  select f.id, p.display_name, case
    when f.accepted_at is not null then 'amigos'
    when f.requester_id = auth.uid() then 'enviado'
    else 'recebido' end
  from rank_friendships f
  join rank_participants p
    on p.profile_id = case when f.requester_id = auth.uid() then f.addressee_id else f.requester_id end
  where auth.uid() in (f.requester_id, f.addressee_id)
  order by p.display_name;
$$ language sql security definer stable set search_path = public;

-- Rank entre mim e meus amigos. Quem ainda não pontuou aparece com zero.
create or replace function rank_friends_board(p_season date)
returns table (
  n integer, total integer, display_name text, points integer, active_days integer,
  minutes integer, place integer, is_me boolean, in_prize boolean
) as $$
  with people as (
    select auth.uid() as id
    union
    select case when f.requester_id = auth.uid() then f.addressee_id else f.requester_id end
    from rank_friendships f
    where auth.uid() in (f.requester_id, f.addressee_id) and f.accepted_at is not null
  ), entries as (
    select p.profile_id, p.display_name, coalesce(s.points, 0) as points,
      coalesce(s.active_days, 0) as active_days, coalesce(s.minutes, 0) as minutes, e.profile_id is not null as in_prize
    from people
    join rank_participants p on p.profile_id = people.id
    left join rank_scores(p_season) s on s.profile_id = p.profile_id
    left join rank_prize_entries e
      on e.profile_id = p.profile_id and e.season = date_trunc('month', p_season::timestamp)::date
  )
  select
    (row_number() over (order by x.points desc, x.active_days desc, x.minutes desc, x.display_name, x.profile_id))::integer,
    (count(*) over ())::integer, x.display_name, x.points, x.active_days, x.minutes,
    (rank() over (order by x.points desc, x.active_days desc, x.minutes desc))::integer,
    x.profile_id = auth.uid(), x.in_prize
  from entries x
  order by 1;
$$ language sql security definer stable set search_path = public;

revoke all on function
  rank_board(date, smallint, boolean, integer, integer), rank_warm_regions(), rank_friend_code(boolean),
  rank_friend_preview(text), rank_friend_request(text), rank_friend_accept(uuid), rank_friend_remove(uuid),
  rank_friends(), rank_friends_board(date)
from public, anon, authenticated;

grant execute on function
  rank_board(date, smallint, boolean, integer, integer), rank_warm_regions(), rank_friend_code(boolean),
  rank_friend_preview(text), rank_friend_request(text), rank_friend_accept(uuid), rank_friend_remove(uuid),
  rank_friends(), rank_friends_board(date)
to authenticated;
