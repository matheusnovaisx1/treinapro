-- =========================================================
-- 034 — Alunos novos pelo app: personais por região e pedido de contato
-- Rode no SQL Editor do Supabase ANTES de publicar o site, depois da 030. A versão
-- anterior do site continua funcionando. Pode ser aplicada mais de uma vez.
--
-- * o personal só aparece na busca se preencher o anúncio, e sai quando quiser;
-- * só quem treina sem personal vê a busca e pede contato;
-- * nome, WhatsApp e mensagem do aluno chegam apenas ao personal escolhido;
-- * ao recusar, cancelar, fechar com um personal ou passar 60 dias, o contato some.
-- =========================================================

create table if not exists personal_listings (
  profile_id uuid primary key references profiles(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 2 and 40),
  -- Declarado pelo personal; o app não confere no conselho, e a tela diz isso.
  cref text not null check (cref ~ '^[0-9]{6}-[GP]/[A-Z]{2}$'),
  about text check (char_length(about) <= 300),
  region_ids smallint[] not null default '{}',
  online boolean not null default false,
  consent_at timestamptz not null default now(),
  check (online or cardinality(region_ids) > 0)
);

create table if not exists contact_requests (
  id uuid primary key default uuid_generate_v4(),
  student_id uuid not null references profiles(id) on delete cascade,
  personal_id uuid not null references profiles(id) on delete cascade,
  personal_name text not null, -- continua legível se o personal sair da busca
  student_name text,
  phone text,
  region_id smallint references rank_regions(id),
  goal text check (goal in ('emagrecer', 'massa', 'saude', 'desempenho', 'comecar')),
  message text check (char_length(message) <= 300),
  status text not null default 'novo' check (status in ('novo', 'chamado', 'aceito', 'recusado')),
  created_at timestamptz not null default now(),
  unique (student_id, personal_id)
);
create index if not exists idx_contact_requests_personal on contact_requests(personal_id, created_at desc);

-- Sem policy de escrita: tudo passa pelas funções abaixo.
alter table personal_listings enable row level security;
alter table contact_requests enable row level security;
revoke all on personal_listings, contact_requests from anon, authenticated;
drop policy if exists "personal_listings_select_own" on personal_listings;
create policy "personal_listings_select_own" on personal_listings for select using (profile_id = auth.uid());
grant select on personal_listings to authenticated;

-- ---------- ANÚNCIO DO PERSONAL ----------
create or replace function personal_listing_save(
  p_display_name text, p_cref text, p_about text, p_region_ids smallint[], p_online boolean
)
returns void as $$
declare
  v_regions smallint[];
begin
  if not exists (select 1 from profiles where id = auth.uid() and role = 'personal') then
    raise exception 'NOT_AUTHORIZED: só personais aparecem na busca';
  end if;
  select coalesce(array_agg(r.id order by r.id), '{}') into v_regions from rank_regions r where r.id = any (p_region_ids);

  insert into personal_listings (profile_id, display_name, cref, about, region_ids, online)
  values (
    auth.uid(), regexp_replace(btrim(p_display_name), '\s+', ' ', 'g'), upper(btrim(p_cref)),
    nullif(btrim(p_about), ''), v_regions, coalesce(p_online, false)
  )
  on conflict (profile_id) do update set
    display_name = excluded.display_name, cref = excluded.cref, about = excluded.about,
    region_ids = excluded.region_ids, online = excluded.online;
end;
$$ language plpgsql security definer set search_path = public;

create or replace function personal_listing_leave()
returns void as $$
  delete from personal_listings where profile_id = auth.uid();
$$ language sql security definer set search_path = public;

-- ---------- BUSCA ----------
-- Quem treina sem personal. Fica de fora quem já tem, para a busca não tirar aluno
-- de ninguém.
create or replace function is_solo_student()
returns boolean as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'aluno' and personal_id is null);
$$ language sql security definer stable set search_path = public;

-- Primeiro quem atende na região, depois só online. A ordem muda a cada dia, para
-- ninguém ficar sempre no topo.
create or replace function personal_directory(p_region_id integer default null)
returns table (
  id uuid, display_name text, cref text, about text, region_ids smallint[], online boolean, avatar_url text
) as $$
  select l.profile_id, l.display_name, l.cref, l.about, l.region_ids, l.online, coalesce(p.avatar_url, p.brand_logo_url)
  from personal_listings l join profiles p on p.id = l.profile_id
  where is_solo_student()
    and (p_region_id is null or p_region_id = any (l.region_ids) or l.online)
  order by coalesce(p_region_id = any (l.region_ids), false) desc,
    md5(l.profile_id::text || (now() at time zone 'America/Sao_Paulo')::date::text)
  limit 60;
$$ language sql security definer stable set search_path = public;

-- ---------- PEDIDO DE CONTATO ----------
create or replace function contact_request_send(
  p_personal_id uuid, p_name text, p_phone text, p_region_id integer, p_goal text, p_message text
)
returns uuid as $$
declare
  v_id uuid;
  v_personal_name text;
  v_name text := regexp_replace(btrim(p_name), '\s+', ' ', 'g');
  v_phone text := regexp_replace(p_phone, '\D', '', 'g');
begin
  -- Trava a própria linha: dois envios ao mesmo tempo não passam do limite.
  perform 1 from profiles where id = auth.uid() for update;
  if not is_solo_student() then
    raise exception 'NOT_AUTHORIZED: só quem treina sem personal pede contato';
  end if;
  select l.display_name into v_personal_name from personal_listings l where l.profile_id = p_personal_id;
  if v_personal_name is null then
    raise exception 'NOT_LISTED';
  end if;
  if coalesce(char_length(v_name), 0) not between 2 and 60 or coalesce(v_phone, '') !~ '^[1-9][0-9]{9,10}$' then
    raise exception 'INVALID_CONTACT';
  end if;

  delete from contact_requests where created_at < now() - interval '60 days';
  if exists (select 1 from contact_requests where student_id = auth.uid() and personal_id = p_personal_id) then
    raise exception 'ALREADY_SENT';
  end if;
  if (select count(*) from contact_requests where student_id = auth.uid() and status <> 'recusado') >= 3 then
    raise exception 'TOO_MANY';
  end if;

  insert into contact_requests (student_id, personal_id, personal_name, student_name, phone, region_id, goal, message)
  values (auth.uid(), p_personal_id, v_personal_name, v_name, v_phone, p_region_id, p_goal, nullif(btrim(p_message), ''))
  returning id into v_id;
  return v_id;
end;
$$ language plpgsql security definer set search_path = public;

-- Recusado não pode ser apagado pelo aluno: senão ele pediria de novo na mesma hora.
create or replace function contact_request_cancel(p_id uuid)
returns void as $$
  delete from contact_requests where id = p_id and student_id = auth.uid() and status <> 'recusado';
$$ language sql security definer set search_path = public;

-- Do lado do aluno. O convite só aparece depois que o personal aceita.
create or replace function contact_requests_mine()
returns table (id uuid, personal_id uuid, personal_name text, status text, created_at timestamptz, invite_token text) as $$
  select c.id, c.personal_id, c.personal_name, c.status, c.created_at,
    case when c.status = 'aceito' then
      (select i.token from invites i where i.personal_id = c.personal_id and i.reusable and i.status = 'pending' limit 1)
    end
  from contact_requests c
  where c.student_id = auth.uid() and c.created_at >= now() - interval '60 days'
  order by c.created_at desc;
$$ language sql security definer stable set search_path = public;

-- Do lado do personal.
create or replace function contact_requests_inbox()
returns table (
  id uuid, student_name text, phone text, region_id smallint, goal text, message text, status text, created_at timestamptz
) as $$
  select c.id, c.student_name, c.phone, c.region_id, c.goal, c.message, c.status, c.created_at
  from contact_requests c
  where c.personal_id = auth.uid() and c.status <> 'recusado' and c.created_at >= now() - interval '60 days'
  order by c.created_at desc;
$$ language sql security definer stable set search_path = public;

-- Devolve o aluno, para o servidor avisar no celular. Recusar apaga o contato.
create or replace function contact_request_answer(p_id uuid, p_status text)
returns uuid as $$
declare
  v_student uuid;
begin
  if p_status is null or p_status not in ('chamado', 'aceito', 'recusado') then
    raise exception 'INVALID_STATUS';
  end if;
  update contact_requests set
    status = case when status = 'aceito' and p_status = 'chamado' then status else p_status end,
    student_name = case when p_status = 'recusado' then null else student_name end,
    phone = case when p_status = 'recusado' then null else phone end,
    region_id = case when p_status = 'recusado' then null else region_id end,
    goal = case when p_status = 'recusado' then null else goal end,
    message = case when p_status = 'recusado' then null else message end
  where id = p_id and personal_id = auth.uid() and status <> 'recusado'
    and created_at >= now() - interval '60 days'
  returning student_id into v_student;
  if v_student is null then
    raise exception 'NOT_FOUND';
  end if;
  return v_student;
end;
$$ language plpgsql security definer set search_path = public;

-- Quem passou a ter personal não procura mais: os pedidos e o telefone somem.
create or replace function contact_requests_close()
returns trigger as $$
begin
  delete from contact_requests where student_id = new.id;
  return new;
end;
$$ language plpgsql security definer set search_path = public;

create or replace trigger trg_contact_requests_close
  after update of personal_id on profiles
  for each row when (new.personal_id is not null and old.personal_id is distinct from new.personal_id)
  execute function contact_requests_close();

-- ---------- PERMISSÕES ----------
revoke all on function
  personal_listing_save(text, text, text, smallint[], boolean), personal_listing_leave(), is_solo_student(),
  personal_directory(integer), contact_request_send(uuid, text, text, integer, text, text), contact_request_cancel(uuid),
  contact_requests_mine(), contact_requests_inbox(), contact_request_answer(uuid, text), contact_requests_close()
from public, anon, authenticated;
grant execute on function
  personal_listing_save(text, text, text, smallint[], boolean), personal_listing_leave(),
  personal_directory(integer), contact_request_send(uuid, text, text, integer, text, text), contact_request_cancel(uuid),
  contact_requests_mine(), contact_requests_inbox(), contact_request_answer(uuid, text)
to authenticated;
