-- =========================================================
-- 025 — Números de uso (tela /numeros, só para a dona do app)
-- Rode no SQL Editor do Supabase ANTES de publicar o site. A versão anterior do
-- site continua funcionando depois dela.
--
-- O que é guardado, e só isto:
--   * usage_days: a conta entrou no app naquele dia (sem hora, tela ou aparelho);
--   * usage_visits: total de visitas do dia sem login, sem saber de quem.
-- O resto dos números sai de contas, convites e treinos que já existem.
--
-- Depois de rodar, autorize quem pode ver a tela (uma vez só):
--   insert into app_owners (profile_id) select id from profiles where email = 'EMAIL_DA_DONA';
-- =========================================================

create table app_owners (
  profile_id uuid primary key references profiles(id) on delete cascade
);

create table usage_days (
  profile_id uuid not null references profiles(id) on delete cascade,
  day date not null,
  primary key (profile_id, day)
);
create index idx_usage_days_day on usage_days(day);

create table usage_visits (
  day date not null,
  page text not null check (page in ('inicio', 'cadastro')),
  visits integer not null default 0,
  primary key (day, page)
);

-- Sem policy: ninguém lê nem grava direto, só as funções abaixo.
alter table app_owners enable row level security;
alter table usage_days enable row level security;
alter table usage_visits enable row level security;
revoke all on app_owners, usage_days, usage_visits from anon, authenticated;

create or replace function is_app_owner()
returns boolean as $$
  select exists (select 1 from app_owners where profile_id = auth.uid());
$$ language sql security definer stable set search_path = public;

-- Chamada só pelo servidor (/api/uso). Com conta: marca o dia. Sem conta: soma uma visita.
create or replace function usage_track(p_profile_id uuid, p_page text)
returns void as $$
declare
  v_today date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  if p_profile_id is not null then
    insert into usage_days (profile_id, day)
    select id, v_today from profiles
    where id = p_profile_id and id not in (select profile_id from app_owners)
    on conflict do nothing;
  elsif p_page is not null then
    insert into usage_visits (day, page, visits) values (v_today, p_page, 1)
    on conflict (day, page) do update set visits = usage_visits.visits + 1;
  end if;
end;
$$ language plpgsql security definer set search_path = public;

-- Tudo o que a tela mostra, só em totais. p_days: contas criadas nos últimos N dias
-- (nulo = todas). As contas da dona ficam fora de todos os números.
create or replace function usage_report(p_days integer default 30)
returns jsonb as $$
declare
  v_today date := (now() at time zone 'America/Sao_Paulo')::date;
  v_from date := coalesce(v_today - p_days + 1, '2000-01-01'::date);
  v_since date := least((select min(day) from usage_days), (select min(day) from usage_visits));
begin
  if not is_app_owner() then
    raise exception 'NOT_AUTHORIZED: só a dona do app vê os números';
  end if;

  return (
    with people as (
      select p.id, p.role, p.personal_id, (p.created_at at time zone 'America/Sao_Paulo')::date as born
      from profiles p where p.id not in (select profile_id from app_owners)
    ), visits as (
      -- bloco 0 = últimos 7 dias, contando hoje; bloco 1 = os 7 anteriores...
      select distinct u.profile_id, (v_today - u.day) / 7 as block
      from usage_days u join people on people.id = u.profile_id
      where u.day > v_today - 56
    ), done as (
      select s.profile_id, l.workout_id, (l.completed_at at time zone 'America/Sao_Paulo')::date as day
      from workout_logs l join students s on s.id = l.student_id
      join people on people.id = s.profile_id
    ), trainees as (
      select p.id, p.personal_id is null as solo,
        (select count(distinct d.day) from done d where d.profile_id = p.id) as days,
        exists (select 1 from workouts w join students s on s.id = w.student_id where s.profile_id = p.id) as has_workout
      from people p where p.role = 'aluno' and p.born >= v_from
    ), coaches as (
      select p.id,
        exists (select 1 from invites i where i.personal_id = p.id) as invited,
        exists (select 1 from profiles a where a.personal_id = p.id) as has_student,
        exists (select 1 from workouts w where w.personal_id = p.id) as has_workout,
        exists (select 1 from workouts w join workout_logs l on l.workout_id = w.id where w.personal_id = p.id) as trained
      from people p where p.role = 'personal' and p.born >= v_from
    )
    select jsonb_build_object(
      'today', v_today,
      'since', v_since,
      'totals', (select jsonb_build_object(
        'solo', count(*) filter (where role = 'aluno' and personal_id is null),
        'students', count(*) filter (where role = 'aluno' and personal_id is not null),
        'personals', count(*) filter (where role = 'personal')) from people),
      'active', (select jsonb_build_array(
        count(*) filter (where block = 0), count(*) filter (where block = 1)) from visits),
      'returned', (select count(*) from visits a join visits b using (profile_id) where a.block = 0 and b.block = 1),
      'accounts', (select jsonb_build_array(
        count(*) filter (where born > v_today - 7),
        count(*) filter (where born > v_today - 14 and born <= v_today - 7)) from people),
      'workouts', (select jsonb_build_array(
        count(*) filter (where day > v_today - 7),
        count(*) filter (where day > v_today - 14 and day <= v_today - 7)) from done),
      'weeks', (select jsonb_agg(jsonb_build_object(
          'from', v_today - g * 7 - 6, 'to', v_today - g * 7,
          'people', (select count(*) from visits where block = g)) order by g desc)
        -- semana medida pela metade pareceria queda; só a atual aparece incompleta
        from generate_series(0, 7) g where v_today - g * 7 - 6 >= v_since or (g = 0 and v_since is not null)),
      'before', jsonb_build_object(
        'home', (select coalesce(sum(visits), 0) from usage_visits where page = 'inicio' and day >= v_from),
        'signup', (select coalesce(sum(visits), 0) from usage_visits where page = 'cadastro' and day >= v_from),
        -- mesmo período das visitas, para a comparação ser justa
        'accounts', (select count(*) from people where born >= greatest(v_from, v_since)),
        'unfinished', (select count(*) from auth.users u
          where not exists (select 1 from profiles p where p.id = u.id)
            and (u.created_at at time zone 'America/Sao_Paulo')::date >= v_from)),
      'solo', (select jsonb_build_array(count(*), count(*) filter (where has_workout),
        count(*) filter (where has_workout and days >= 1), count(*) filter (where has_workout and days >= 2))
        from trainees where solo),
      'students', (select jsonb_build_array(count(*), count(*) filter (where has_workout),
        count(*) filter (where has_workout and days >= 1), count(*) filter (where has_workout and days >= 2))
        from trainees where not solo),
      'personals', (select jsonb_build_array(count(*), count(*) filter (where invited or has_student),
        count(*) filter (where has_student), count(*) filter (where has_student and has_workout),
        count(*) filter (where has_student and trained)) from coaches)
    )
  );
end;
$$ language plpgsql security definer stable set search_path = public;

revoke all on function is_app_owner(), usage_track(uuid, text), usage_report(integer) from public, anon, authenticated;
grant execute on function is_app_owner(), usage_report(integer) to authenticated;
grant execute on function usage_track(uuid, text) to service_role;
