-- Aplicar após 034. Mantém a assinatura anterior, sem guardar novos telefones.
begin;
create or replace function personal_search(p_query text, p_region_id integer default null)
returns table (
  id uuid, display_name text, cref text, about text, region_ids smallint[], online boolean, avatar_url text
) as $$
  select l.profile_id, l.display_name, l.cref, l.about, l.region_ids, l.online, coalesce(p.avatar_url, p.brand_logo_url)
  from personal_listings l join profiles p on p.id = l.profile_id
  where is_solo_student()
    and (p_region_id is null or p_region_id = any (l.region_ids) or l.online)
    and (strpos(lower(l.display_name), lower(btrim(p_query))) > 0
      or strpos(lower(l.cref), lower(btrim(p_query))) > 0)
  order by coalesce(p_region_id = any (l.region_ids), false) desc,
    md5(l.profile_id::text || (now() at time zone 'America/Sao_Paulo')::date::text)
  limit 60;
$$ language sql security definer stable set search_path = public;

create or replace function contact_request_send(
  p_personal_id uuid, p_name text, p_phone text, p_region_id integer, p_goal text, p_message text
)
returns uuid as $$
declare
  v_id uuid;
  v_personal_name text;
  v_name text := regexp_replace(btrim(p_name), '\s+', ' ', 'g');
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
  if coalesce(char_length(v_name), 0) not between 2 and 60 then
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
  values (auth.uid(), p_personal_id, v_personal_name, v_name, null, p_region_id, p_goal, nullif(btrim(p_message), ''))
  returning id into v_id;
  return v_id;
end;
$$ language plpgsql security definer set search_path = public;

-- Mensagens da consulta, antes do vínculo. Cancelar ou iniciar o acompanhamento
-- remove o pedido e suas mensagens. Ao recusar, o pedido fica sem dados pessoais.
create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.contact_requests(id) on delete cascade,
  from_student boolean not null,
  body text not null check (char_length(btrim(body)) between 1 and 1000),
  created_at timestamptz not null default clock_timestamp()
);
create index if not exists contact_messages_thread on public.contact_messages(request_id, created_at);
alter table public.contact_messages enable row level security;
revoke all on public.contact_messages from public, anon, authenticated;

create or replace function public.contact_clear_messages()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from contact_messages where request_id = new.id;
  return new;
end;
$$;
create or replace trigger contact_clear_refused after update of status on public.contact_requests
  for each row when (new.status = 'recusado') execute function public.contact_clear_messages();

create or replace function public.contact_thread(p_id uuid)
returns table(id uuid, body text, mine boolean, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
declare
  r contact_requests%rowtype;
begin
  select * into r from contact_requests c where c.id = p_id
    and auth.uid() in (c.student_id, c.personal_id)
    and c.status <> 'recusado' and c.created_at >= now() - interval '60 days';
  if not found then raise exception 'NOT_FOUND'; end if;
  return query
    select r.id, r.message, r.student_id = auth.uid(), r.created_at where r.message is not null
    union all
    select m.id, m.body, m.from_student = (r.student_id = auth.uid()), m.created_at
      from contact_messages m where m.request_id = p_id
    order by 4, 1;
end;
$$;

create or replace function public.contact_message_send(p_id uuid, p_body text)
returns void language plpgsql security definer set search_path = public as $$
declare
  r contact_requests%rowtype;
begin
  select * into r from contact_requests c where c.id = p_id
    and auth.uid() in (c.student_id, c.personal_id)
    and c.status <> 'recusado' and c.created_at >= now() - interval '60 days' for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if p_body is null or p_body !~ '[^[:space:]]' or char_length(p_body) > 1000 then
    raise exception 'INVALID_MESSAGE';
  end if;
  insert into contact_messages(request_id, from_student, body)
    values (p_id, r.student_id = auth.uid(), btrim(p_body));
  if r.personal_id = auth.uid() and r.status = 'novo' then
    update contact_requests set status = 'chamado' where id = p_id;
  end if;
end;
$$;
revoke all on function public.contact_clear_messages(), public.contact_thread(uuid),
  public.contact_message_send(uuid,text), public.personal_search(text,integer) from public, anon, authenticated;
grant execute on function public.contact_thread(uuid), public.contact_message_send(uuid,text),
  public.personal_search(text,integer) to authenticated;
commit;
