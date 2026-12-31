-- Contadores da navegação. Aplicar após 048.
begin;
create table if not exists public.menu_notices (
  recipient uuid not null references profiles(id) on delete cascade,
  event_key text not null,
  destination text not null,
  created_at timestamptz not null default now(),
  seen_at timestamptz,
  primary key (recipient,event_key)
);
alter table public.menu_notices enable row level security;
revoke all on public.menu_notices from public, anon, authenticated;

-- O envio ao aparelho é opcional. O indicador independe da permissão de push.
create or replace function public.menu_notify(p_user uuid, p_key text, p_path text)
returns void language sql security definer set search_path = public as $$
  insert into menu_notices(recipient,event_key,destination) values(p_user,p_key,p_path)
  on conflict do nothing;
  delete from menu_notices where recipient = p_user and created_at < now() - interval '60 days';
$$;
revoke all on function public.menu_notify(uuid,text,text) from public, anon, authenticated;
grant execute on function public.menu_notify(uuid,text,text) to service_role;

alter table public.contact_messages add column if not exists read_at timestamptz;
alter table public.rank_friendships add column if not exists menu_seen_at timestamptz;
alter table public.rank_group_invites add column if not exists menu_seen_at timestamptz;
alter table public.contact_requests add column if not exists menu_seen_at timestamptz;

-- Só marca as mensagens recebidas e exibidas, nunca as que chegaram depois.
create or replace function public.contact_messages_seen(p_id uuid, p_ids uuid[])
returns void language sql security definer set search_path = public as $$
  update contact_messages m set read_at = now()
  from contact_requests c where m.request_id = c.id and c.id = p_id and m.id = any(p_ids)
    and m.read_at is null and auth.uid() = case when m.from_student then c.personal_id else c.student_id end;
$$;

-- p_path só é enviado ao entrar na área. Atualizações periódicas apenas consultam.
create or replace function public.menu_counts(p_path text default null)
returns table(destination text, amount integer)
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  trainer boolean;
  coach uuid;
begin
  select p.role = 'personal', p.personal_id into trainer, coach from profiles p where p.id = uid;
  if not found then return; end if;
  if p_path is not null then
    update menu_notices n set seen_at = now()
      where n.recipient = uid and (n.destination = p_path or p_path like n.destination || '/%') and n.seen_at is null;
    if p_path in ('/aluno/dashboard', '/personal/dashboard') then
      perform link_notices_seen();
    end if;
    if p_path = '/aluno/rank' then
      perform rank_alerts_seen();
    end if;
    if p_path = '/aluno/amigos' then
      update rank_friendships set menu_seen_at = now()
        where addressee_id = uid and accepted_at is null and menu_seen_at is null;
    end if;
    if p_path in ('/aluno/grupos','/aluno/amigos') then
      update rank_group_invites set menu_seen_at = now() where recipient = uid and menu_seen_at is null;
    end if;
    if p_path = '/personal/novos-alunos' then
      update contact_requests set menu_seen_at = now() where personal_id = uid and menu_seen_at is null;
    end if;
  end if;

  return query
    with items(path) as (
      select n.destination from menu_notices n
        where n.recipient = uid and n.seen_at is null and n.created_at >= now() - interval '60 days'
      union all
      select case when trainer then '/personal/chat' else '/aluno/chat' end
        from messages m where m.receiver_id = uid and m.read_at is null and (trainer or m.sender_id = coach)
      union all
      select case when trainer then '/personal/dashboard' else '/aluno/dashboard' end
        from link_notices where recipient_id = uid
      union all
      select '/aluno/amigos' from rank_friendships
        where addressee_id = uid and accepted_at is null and menu_seen_at is null
      union all
      select '/aluno/grupos' from rank_group_invites where recipient = uid and menu_seen_at is null
      union all
      select '/aluno/rank' from rank_friend_alerts
        where recipient_id = uid and seen_at is null
          and created_at >= date_trunc('month', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo'
      union all
      select '/personal/novos-alunos' from contact_requests c
        where c.personal_id = uid and c.status = 'novo' and c.menu_seen_at is null and c.created_at >= now() - interval '60 days'
      union all
      select case when trainer then '/personal/novos-alunos' else '/aluno/personais' end
        from contact_requests c join contact_messages m on m.request_id = c.id
        where c.status <> 'recusado' and c.created_at >= now() - interval '60 days' and m.read_at is null
          and ((c.personal_id = uid and m.from_student) or (c.student_id = uid and not m.from_student))
    )
    select path, count(*)::integer from items group by path;
end;
$$;
revoke all on function public.menu_counts(text), public.contact_messages_seen(uuid,uuid[]) from public, anon;
grant execute on function public.menu_counts(text), public.contact_messages_seen(uuid,uuid[]) to authenticated;
commit;
