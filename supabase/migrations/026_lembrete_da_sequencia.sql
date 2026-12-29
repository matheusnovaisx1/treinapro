-- =========================================================
-- 026 — Lembrete da sequência no celular
-- Rode no SQL Editor do Supabase ANTES de publicar o site, depois da 022. Não
-- depende da 023 nem da 024. A versão anterior do site continua funcionando.
--
-- * cada pessoa recebe no máximo um aviso no celular por dia, somando lembretes
--   e o aviso de que um amigo passou;
-- * os lembretes podem ser desligados em Minha conta.
-- =========================================================

create table push_prefs (
  profile_id uuid primary key references profiles(id) on delete cascade,
  reminders boolean not null default true,
  last_sent_on date -- dia (Brasília) do último aviso, de qualquer tipo
);

alter table push_prefs enable row level security;
revoke all on push_prefs from anon, authenticated;
create policy "push_prefs_select_own" on push_prefs for select using (profile_id = auth.uid());
grant select on push_prefs to authenticated;

create or replace function push_set_reminders(p_on boolean)
returns void as $$
  insert into push_prefs (profile_id, reminders) values (auth.uid(), p_on)
  on conflict (profile_id) do update set reminders = excluded.reminders;
$$ language sql security definer set search_path = public;

-- Quem pode receber lembrete hoje e os dias em que treinou, com a mesma regra de
-- trainedDays (src/lib/streak.ts): treino concluído no app ou 20 minutos no rank,
-- somando o medido e o digitado. A sequência em si é calculada no servidor do app.
create or replace function push_reminder_targets()
returns table (profile_id uuid, days date[]) as $$
  with targets as (
    select distinct s.profile_id
    from students s
    left join push_prefs p on p.profile_id = s.profile_id
    where s.status = 'active'
      and exists (select 1 from push_subscriptions u where u.user_id = s.profile_id)
      and coalesce(p.reminders, true)
      and p.last_sent_on is distinct from (now() at time zone 'America/Sao_Paulo')::date
  ), minutes as (
    select a.profile_id, (a.started_at at time zone 'America/Sao_Paulo')::date as day,
      rank_minutes(range_agg(tstzrange(a.started_at, a.ended_at))) as total
    from rank_activities a join targets t on t.profile_id = a.profile_id
    group by 1, 2
    union all
    select m.profile_id, m.day, m.minutes
    from rank_manual_activities m join targets t on t.profile_id = m.profile_id
  ), trained as (
    select s.profile_id, (l.completed_at at time zone 'America/Sao_Paulo')::date as day
    from workout_logs l
    join students s on s.id = l.student_id
    join targets t on t.profile_id = s.profile_id
    union
    select m.profile_id, m.day from minutes m group by 1, 2 having sum(m.total) >= 20
  )
  select t.profile_id, coalesce(array_agg(d.day order by d.day) filter (where d.day is not null), '{}')
  from targets t left join trained d on d.profile_id = t.profile_id
  group by t.profile_id;
$$ language sql security definer stable set search_path = public;

-- Reserva o aviso do dia. Devolve só quem ainda não recebeu nenhum hoje.
create or replace function push_claim_day(p_ids uuid[])
returns table (profile_id uuid) as $$
  insert into push_prefs as p (profile_id, last_sent_on)
  select distinct i, (now() at time zone 'America/Sao_Paulo')::date from unnest(p_ids) i
  on conflict (profile_id) do update set last_sent_on = excluded.last_sent_on
    where p.last_sent_on is distinct from excluded.last_sent_on
  returning p.profile_id;
$$ language sql security definer set search_path = public;

-- Igual à da 020, mas respeitando o limite somado com os lembretes.
create or replace function rank_claim_alert_pushes(p_actor uuid)
returns table (recipient_id uuid, actor_name text) as $$
declare
  v_now timestamp := now() at time zone 'America/Sao_Paulo';
begin
  if extract(hour from v_now) not between 8 and 20 then return; end if;

  return query
  with due as (
    update rank_participants p set alert_pushed_at = now()
    where p.friend_alerts
      and (p.alert_pushed_at is null or (p.alert_pushed_at at time zone 'America/Sao_Paulo')::date < v_now::date)
      and not exists (select 1 from push_prefs d where d.profile_id = p.profile_id and d.last_sent_on = v_now::date)
      and exists (
        select 1 from rank_friend_alerts a join rank_friendships f on f.id = a.friendship_id
        where a.recipient_id = p.profile_id and a.pushed_at is null and a.seen_at is null
          and a.created_at > now() - interval '1 hour'
          and p_actor in (f.requester_id, f.addressee_id) and p_actor <> p.profile_id
      )
    returning p.profile_id
  ), marked as (
    update rank_friend_alerts a set pushed_at = now()
    from due where a.recipient_id = due.profile_id and a.pushed_at is null
  )
  select c.profile_id, (select n.display_name from rank_participants n where n.profile_id = p_actor)
  from push_claim_day(array(select due.profile_id from due)) c;
end;
$$ language plpgsql security definer set search_path = public;

revoke all on function push_set_reminders(boolean), push_reminder_targets(), push_claim_day(uuid[]) from public, anon, authenticated;
grant execute on function push_set_reminders(boolean) to authenticated;
grant execute on function push_reminder_targets(), push_claim_day(uuid[]) to service_role;
