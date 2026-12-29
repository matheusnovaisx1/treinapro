-- =========================================================
-- 024 — Rank dos personais
-- Rode no SQL Editor do Supabase, depois da 022 e ANTES de publicar o site.
-- Só acrescenta: a versão anterior do site continua funcionando depois dela.
-- =========================================================

-- ---------- RANK DOS PERSONAIS ----------
-- Os alunos que estão no rank somam para o personal deles. Espelhado em
-- PERSONAL_RULES (src/lib/rank.ts).
--   * Conta o aluno com 3 dias ou mais de treino no mês, para um treino solto não
--     derrubar a turma.
--   * A nota é a média de pontos desses alunos, puxada para a média de todas as
--     turmas como se houvesse mais 3 alunos medianos. Turma grande não ganha só
--     pelo tamanho, e turma pequena não ganha só por ter um aluno muito ativo.
--   * Com menos de 3 alunos contando, a turma não aparece: a média revelaria os
--     pontos de cada um. Três é também o que cabe no plano gratuito novo.
-- O personal só aparece se quiser. Nomes de alunos nunca saem daqui.
create table rank_personals (
  profile_id uuid primary key references profiles(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 2 and 40),
  consent_at timestamptz not null default now()
);

alter table rank_personals enable row level security;
revoke all on rank_personals from anon, authenticated;
create policy "rank_personals_select_own" on rank_personals for select using (profile_id = auth.uid());
grant select on rank_personals to authenticated;

-- O aluno pode ficar no rank sem somar para a turma.
alter table rank_participants add column count_for_personal boolean not null default true;

-- Desde quando o aluno está com o personal atual: treino anterior não conta para
-- ele. created_at não serve, porque quem treinava sozinho mantém a mesma linha.
alter table students add column linked_at timestamptz not null default now();
update students set linked_at = created_at;

create or replace function students_mark_linked()
returns trigger as $$
begin
  new.linked_at := now();
  return new;
end;
$$ language plpgsql set search_path = public;

create trigger trg_students_mark_linked
  before update of personal_id on students
  for each row when (old.personal_id is distinct from new.personal_id)
  execute function students_mark_linked();

create or replace function rank_personal_join(p_display_name text)
returns void as $$
begin
  if not exists (select 1 from profiles where id = auth.uid() and role = 'personal') then
    raise exception 'NOT_AUTHORIZED: só personais entram neste rank';
  end if;
  insert into rank_personals (profile_id, display_name)
  values (auth.uid(), regexp_replace(btrim(p_display_name), '\s+', ' ', 'g'))
  on conflict (profile_id) do update set display_name = excluded.display_name;
end;
$$ language plpgsql security definer set search_path = public;

create or replace function rank_personal_leave()
returns void as $$
  delete from rank_personals where profile_id = auth.uid();
$$ language sql security definer set search_path = public;

create or replace function rank_set_personal_share(p_on boolean)
returns void as $$
  update rank_participants set count_for_personal = p_on where profile_id = auth.uid();
$$ language sql security definer set search_path = public;

-- Interna: pontos do mês de cada aluno pelo personal atual (mesma regra da rank_scores_of).
create or replace function rank_personal_students(p_season date)
returns table (personal_id uuid, profile_id uuid, points integer, active_days integer, manual boolean) as $$
  with month as (
    select date_trunc('month', p_season::timestamp)::date as first,
      (date_trunc('month', p_season::timestamp) + interval '1 month')::date as next
  ), scored as (
    select s.personal_id, d.profile_id, d.manual, 40 + least(d.total, 60) as day_points,
      row_number() over (partition by d.profile_id, date_trunc('week', d.day::timestamp) order by d.total desc, d.day) as week_pos
    from month
    cross join lateral rank_daily(month.first, month.next, true) d
    join rank_participants p on p.profile_id = d.profile_id and p.count_for_personal
    join profiles a on a.id = d.profile_id
    join students s on s.profile_id = a.id and s.personal_id = a.personal_id
    where d.total >= 20 and d.day >= (s.linked_at at time zone 'America/Sao_Paulo')::date
  )
  select personal_id, profile_id, coalesce(sum(day_points) filter (where week_pos <= 5), 0)::integer,
    count(*)::integer, bool_or(manual)
  from scored
  group by personal_id, profile_id;
$$ language sql security definer stable set search_path = public;

-- As turmas que aparecem. slug vem só de quem ligou a página pública.
create or replace function rank_personal_board(p_season date)
returns table (
  place integer, total integer, display_name text, slug text, score numeric, students integer, is_mine boolean, manual boolean
) as $$
  with classes as (
    select r.profile_id, r.display_name, count(*)::integer as n, sum(s.points)::numeric as pts, bool_or(s.manual) as manual
    from rank_personal_students(p_season) s
    join rank_personals r on r.profile_id = s.personal_id
    where s.active_days >= 3
      -- quem entrou depois não aparece em mês que já acabou
      and r.consent_at < (date_trunc('month', p_season::timestamp) + interval '1 month') at time zone 'America/Sao_Paulo'
    group by r.profile_id, r.display_name
    having count(*) >= 3
  ), overall as (
    select sum(pts) / sum(n) as mean from classes
  ), scored as (
    select c.*, round((c.pts + 3 * o.mean) / (c.n + 3), 1) as score from classes c cross join overall o
  ), board as (
    select x.*, (rank() over (order by x.score desc, x.n desc))::integer as pos, (count(*) over ())::integer as lines,
      x.profile_id = auth.uid()
        or x.profile_id = (select a.personal_id from profiles a where a.id = auth.uid()) as mine
    from scored x
  )
  select b.pos, b.lines, b.display_name, v.public_slug, b.score, b.n, coalesce(b.mine, false), b.manual
  from board b
  left join public_personal_profiles v on v.id = b.profile_id
  where auth.uid() is not null and (b.pos <= 100 or b.mine)
  order by b.pos, b.display_name;
$$ language sql security definer stable set search_path = public;

-- Para o personal: quantos alunos já contam. Só quantidades, sem dizer quem.
create or replace function rank_personal_progress(p_season date)
returns table (students integer, joined integer, counting integer) as $$
  select
    (select count(*) from students s where s.personal_id = p.id)::integer,
    (select count(*) from students s
      join profiles a on a.id = s.profile_id and a.personal_id = p.id
      join rank_participants r on r.profile_id = a.id and r.count_for_personal
      where s.personal_id = p.id)::integer,
    (select count(*) from rank_personal_students(p_season) x where x.personal_id = p.id and x.active_days >= 3)::integer
  from profiles p where p.id = auth.uid() and p.role = 'personal';
$$ language sql security definer stable set search_path = public;

-- Para o aluno com personal: nome da turma no rank (nulo se o personal não entrou)
-- quantos dias dele já valem para ela neste mês e se ele deixa os pontos somarem.
create or replace function rank_personal_mine(p_season date)
returns table (display_name text, my_days integer, counts boolean) as $$
  select r.display_name,
    coalesce((select x.active_days from rank_personal_students(p_season) x where x.profile_id = a.id), 0),
    coalesce(p.count_for_personal, false)
  from profiles a
  left join rank_personals r on r.profile_id = a.personal_id
  left join rank_participants p on p.profile_id = a.id
  where a.id = auth.uid() and a.personal_id is not null;
$$ language sql security definer stable set search_path = public;

revoke all on function
  students_mark_linked(), rank_personal_join(text), rank_personal_leave(), rank_set_personal_share(boolean),
  rank_personal_students(date), rank_personal_board(date), rank_personal_progress(date), rank_personal_mine(date)
from public, anon, authenticated;

grant execute on function
  rank_personal_join(text), rank_personal_leave(), rank_set_personal_share(boolean),
  rank_personal_board(date), rank_personal_progress(date), rank_personal_mine(date)
to authenticated;
