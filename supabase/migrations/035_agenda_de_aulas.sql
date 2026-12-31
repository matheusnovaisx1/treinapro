-- =========================================================
-- 035 — Agenda de aulas do personal
-- Rode no SQL Editor do Supabase ANTES de publicar o site, depois da 029. Não depende
-- da 030 à 034. A versão anterior do site continua funcionando. Pode ser rodada de novo.
--
-- * o personal marca aulas, uma ou várias de uma vez, muda o horário e cancela;
-- * o aluno confirma ou pede para remarcar, com sugestão de horário se quiser;
-- * ninguém grava direto na tabela: tudo passa pelas funções abaixo.
-- =========================================================
begin;

create table if not exists lessons (
  id uuid primary key default gen_random_uuid(),
  personal_id uuid not null references profiles(id) on delete cascade,
  student_id uuid not null references students(id) on delete cascade,
  -- Aulas marcadas juntas ("toda segunda e quarta") têm o mesmo series_id.
  series_id uuid,
  starts_at timestamptz not null,
  minutes integer not null check (minutes between 15 and 240),
  place text check (char_length(place) <= 80),
  -- marcada: espera o aluno; remarcar: espera o personal.
  status text not null default 'marcada' check (status in ('marcada', 'confirmada', 'remarcar', 'cancelada')),
  proposed_at timestamptz,
  note text check (char_length(note) <= 200),
  -- Quem mexeu por último. Tudo que muda na mesma ação tem o mesmo updated_at.
  updated_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_lessons_personal on lessons(personal_id, starts_at);
create index if not exists idx_lessons_student on lessons(student_id, starts_at);
create index if not exists idx_lessons_starts on lessons(starts_at);

alter table lessons enable row level security;
revoke all on lessons from anon, authenticated;
grant select on lessons to authenticated;
grant all on lessons to service_role;

drop policy if exists "lessons_personal_select" on lessons;
create policy "lessons_personal_select" on lessons for select to authenticated
  using (personal_id = (select auth.uid()) and is_personal_of_student(student_id));

drop policy if exists "lessons_student_select" on lessons;
create policy "lessons_student_select" on lessons for select to authenticated
  using (is_owner_of_student(student_id));

-- ---------- PERSONAL ----------
-- Dias e hora são os de Brasília. Devolve uma das aulas criadas.
create or replace function lesson_create(p_student_id uuid, p_days date[], p_time time, p_minutes integer, p_place text default null)
returns uuid as $$
declare
  v_series uuid := case when cardinality(p_days) > 1 then gen_random_uuid() end;
  v_id uuid;
begin
  if not exists (
    select 1 from students s where s.id = p_student_id and s.personal_id = auth.uid() and s.profile_id <> s.personal_id
  ) then
    raise exception 'NOT_AUTHORIZED';
  end if;
  if p_time is null or coalesce(cardinality(p_days), 0) not between 1 and 200 then
    raise exception 'INVALID';
  end if;
  if exists (
    select 1 from unnest(p_days) d
    where d is null or (d + p_time) at time zone 'America/Sao_Paulo' <= now() or d > current_date + 400
  ) then
    raise exception 'PAST';
  end if;

  with created as (
    insert into lessons (personal_id, student_id, series_id, starts_at, minutes, place, updated_by)
    select auth.uid(), p_student_id, v_series, (d + p_time) at time zone 'America/Sao_Paulo', p_minutes,
      nullif(trim(p_place), ''), auth.uid()
    from (select distinct unnest(p_days) as d) x
    returning id, starts_at
  )
  select id into v_id from created order by starts_at limit 1;
  return v_id;
end;
$$ language plpgsql security definer set search_path = public;

-- Muda dia, hora, duração ou local. Com p_following, as próximas da mesma repetição que
-- caem no mesmo dia da semana e hora mudam junto. Mudou o horário, o aluno confirma de novo.
create or replace function lesson_move(
  p_id uuid, p_day date, p_time time, p_minutes integer, p_place text default null, p_following boolean default false
)
returns void as $$
declare
  v lessons%rowtype;
  v_new timestamptz := (p_day + p_time) at time zone 'America/Sao_Paulo';
begin
  select * into v from lessons where id = p_id for update;
  if v.id is null or v.personal_id <> auth.uid() or not is_personal_of_student(v.student_id) then
    raise exception 'NOT_AUTHORIZED';
  end if;
  if v.status = 'cancelada' then raise exception 'CHANGED'; end if;
  if v_new is null then raise exception 'INVALID'; end if;
  if v_new <= now() or p_day > current_date + 400 then raise exception 'PAST'; end if;

  update lessons l set
    starts_at = l.starts_at + (v_new - v.starts_at),
    minutes = p_minutes,
    place = nullif(trim(p_place), ''),
    status = case when v_new <> v.starts_at or l.status = 'remarcar' then 'marcada' else l.status end,
    proposed_at = null, note = null, updated_by = auth.uid(), updated_at = now()
  where l.id = v.id or (
    p_following and l.series_id = v.series_id and l.status <> 'cancelada' and l.starts_at > v.starts_at
    and to_char(l.starts_at at time zone 'America/Sao_Paulo', 'ID HH24:MI') = to_char(v.starts_at at time zone 'America/Sao_Paulo', 'ID HH24:MI')
  );
end;
$$ language plpgsql security definer set search_path = public;

-- Aceita o horário que o aluno sugeriu. p_proposed é o que estava na tela: se o aluno
-- mudou a sugestão no meio tempo, nada acontece.
create or replace function lesson_accept(p_id uuid, p_proposed timestamptz)
returns void as $$
begin
  if p_proposed <= now() then raise exception 'PAST'; end if;
  update lessons set starts_at = proposed_at, status = 'confirmada', proposed_at = null, note = null,
    updated_by = auth.uid(), updated_at = now()
  where id = p_id and personal_id = auth.uid() and is_personal_of_student(student_id)
    and status = 'remarcar' and proposed_at = p_proposed;
  if not found then raise exception 'CHANGED'; end if;
end;
$$ language plpgsql security definer set search_path = public;

-- Com p_following, cancela esta e todas as próximas marcadas junto com ela.
create or replace function lesson_cancel(p_id uuid, p_following boolean default false)
returns void as $$
declare
  v lessons%rowtype;
begin
  select * into v from lessons where id = p_id for update;
  if v.id is null or v.personal_id <> auth.uid() or not is_personal_of_student(v.student_id) then
    raise exception 'NOT_AUTHORIZED';
  end if;
  update lessons set status = 'cancelada', proposed_at = null, note = null, updated_by = auth.uid(), updated_at = now()
  where status <> 'cancelada' and starts_at > now()
    and (id = v.id or (p_following and series_id = v.series_id and starts_at > v.starts_at));
  if not found then raise exception 'CHANGED'; end if;
end;
$$ language plpgsql security definer set search_path = public;

-- ---------- ALUNO ----------
-- Confirma o que estava na tela: p_seen é o updated_at mais novo que ele viu. Aula que
-- mudou depois disso fica de fora, para ninguém confirmar um horário que não leu.
create or replace function lesson_confirm(p_ids uuid[], p_seen timestamptz)
returns integer as $$
declare
  v_count integer;
begin
  update lessons set status = 'confirmada', proposed_at = null, note = null, updated_by = auth.uid(), updated_at = now()
  where id = any(p_ids) and is_owner_of_student(student_id) and personal_id = my_personal_id()
    and status in ('marcada', 'remarcar') and starts_at > now() and updated_at <= p_seen;
  get diagnostics v_count = row_count;
  if v_count = 0 then raise exception 'CHANGED'; end if;
  return v_count;
end;
$$ language plpgsql security definer set search_path = public;

-- Pede para remarcar. Dia e hora são uma sugestão e podem faltar.
create or replace function lesson_ask_change(p_id uuid, p_seen timestamptz, p_day date default null, p_time time default null, p_note text default null)
returns void as $$
declare
  v_new timestamptz := (p_day + p_time) at time zone 'America/Sao_Paulo';
begin
  if v_new <= now() or p_day > current_date + 400 then raise exception 'PAST'; end if;
  update lessons set status = 'remarcar', proposed_at = v_new, note = nullif(trim(p_note), ''),
    updated_by = auth.uid(), updated_at = now()
  where id = p_id and is_owner_of_student(student_id) and personal_id = my_personal_id()
    and status <> 'cancelada' and starts_at > now() and updated_at <= p_seen;
  if not found then raise exception 'CHANGED'; end if;
end;
$$ language plpgsql security definer set search_path = public;

-- ---------- FIM DO ACOMPANHAMENTO ----------
-- Quem troca ou encerra não fica com aula marcada com o personal antigo.
create or replace function lessons_drop_upcoming()
returns trigger as $$
begin
  delete from lessons where student_id = new.id and personal_id = old.personal_id and starts_at > now();
  return null;
end;
$$ language plpgsql security definer set search_path = public;

create or replace trigger trg_lessons_drop_upcoming
  after update of personal_id on students
  for each row when (old.personal_id is distinct from new.personal_id)
  execute function lessons_drop_upcoming();

-- ---------- PERMISSÕES ----------
revoke all on function
  lesson_create(uuid, date[], time, integer, text), lesson_move(uuid, date, time, integer, text, boolean),
  lesson_accept(uuid, timestamptz), lesson_cancel(uuid, boolean), lesson_confirm(uuid[], timestamptz),
  lesson_ask_change(uuid, timestamptz, date, time, text), lessons_drop_upcoming()
from public, anon, authenticated;
grant execute on function
  lesson_create(uuid, date[], time, integer, text), lesson_move(uuid, date, time, integer, text, boolean),
  lesson_accept(uuid, timestamptz), lesson_cancel(uuid, boolean), lesson_confirm(uuid[], timestamptz),
  lesson_ask_change(uuid, timestamptz, date, time, text)
to authenticated;

commit;
