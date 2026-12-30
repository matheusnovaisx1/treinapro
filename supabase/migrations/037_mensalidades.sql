-- =========================================================
-- 037 — Mensalidades com Pix
-- Rode no SQL Editor do Supabase ANTES de publicar o site, depois da 036. Só cria
-- coisas novas: a versão anterior do site continua funcionando. Pode ser aplicada mais
-- de uma vez.
--
-- O dinheiro vai direto do aluno para a chave Pix do personal. O app só guarda valor,
-- vencimento e quem já pagou, sempre pela palavra do personal.
-- Ninguém lê estas tabelas direto: tudo passa pelas funções fee_*.
-- =========================================================

create table if not exists fee_settings (
  personal_id uuid primary key references profiles(id) on delete cascade,
  pix_type text check (pix_type in ('cpf', 'cnpj', 'telefone', 'email', 'aleatoria')),
  pix_key text check (char_length(pix_key) between 5 and 77),
  pix_name text check (char_length(pix_name) between 1 and 25),
  pix_city text check (char_length(pix_city) between 1 and 15),
  auto_remind boolean not null default true,
  check (num_nonnulls(pix_type, pix_key, pix_name, pix_city) in (0, 4))
);

create table if not exists student_fees (
  student_id uuid primary key references students(id) on delete cascade,
  personal_id uuid not null references profiles(id) on delete cascade,
  amount_cents integer not null check (amount_cents between 100 and 1000000),
  due_day smallint not null check (due_day between 1 and 31),
  start_month date not null
);
create index if not exists idx_student_fees_personal on student_fees(personal_id);

create table if not exists fee_charges (
  id uuid primary key default gen_random_uuid(),
  student_id uuid references students(id) on delete set null, -- o histórico do personal continua
  personal_id uuid not null references profiles(id) on delete cascade,
  month date not null,
  due_on date not null,
  amount_cents integer not null,
  informed_at timestamptz, -- o aluno disse que pagou
  paid_at timestamptz,     -- o personal confirmou
  waived_at timestamptz,   -- o personal não vai cobrar
  unique (student_id, personal_id, month)
);
create index if not exists idx_fee_charges_personal on fee_charges(personal_id, month);
create index if not exists idx_fee_charges_open on fee_charges(due_on) where paid_at is null and waived_at is null;

alter table fee_settings enable row level security;
alter table student_fees enable row level security;
alter table fee_charges enable row level security;
revoke all on fee_settings, student_fees, fee_charges from anon, authenticated;
grant all on fee_settings, student_fees, fee_charges to service_role;

-- ---------- INTERNAS ----------
create or replace function fee_today()
returns date as $$ select (now() at time zone 'America/Sao_Paulo')::date $$ language sql stable set search_path = public;

-- Vencimento no mês: dia 31 vira o último dia nos meses mais curtos.
create or replace function fee_due(p_month date, p_day integer)
returns date as $$
  select least(p_month + p_day - 1, (p_month + interval '1 month')::date - 1)
$$ language sql immutable set search_path = public;

-- Cria as cobranças que já deviam existir: as do mês e as que vencem em até 5 dias.
-- Sem parâmetro, para todos os personais.
create or replace function fee_prepare(p_personal uuid default null)
returns void as $$
  insert into fee_charges (student_id, personal_id, month, due_on, amount_cents)
  select f.student_id, f.personal_id, m.month, fee_due(m.month, f.due_day), f.amount_cents
  from student_fees f
  join students s on s.id = f.student_id and s.personal_id = f.personal_id
  cross join lateral (
    select g::date as month
    from generate_series(f.start_month::timestamp, date_trunc('month', fee_today()::timestamp) + interval '1 month', interval '1 month') g
  ) m
  where (p_personal is null or f.personal_id = p_personal)
    and (m.month <= fee_today() or fee_due(m.month, f.due_day) <= fee_today() + 5)
  on conflict (student_id, personal_id, month) do nothing;
$$ language sql security definer set search_path = public;

-- Fim do acompanhamento: para de cobrar. O que já venceu, foi pago ou avisado continua
-- na lista do personal anterior.
create or replace function fee_on_unlink()
returns trigger as $$
begin
  if new.personal_id is distinct from old.personal_id then
    delete from student_fees where student_id = new.id and personal_id = old.personal_id;
    delete from fee_charges
      where student_id = new.id and personal_id = old.personal_id
        and paid_at is null and waived_at is null and informed_at is null and due_on >= fee_today();
  end if;
  return null;
end;
$$ language plpgsql security definer set search_path = public;

create or replace trigger trg_fee_on_unlink
  after update of personal_id on students
  for each row execute function fee_on_unlink();

-- ---------- PERSONAL ----------
create or replace function fee_settings_mine()
returns table (pix_type text, pix_key text, pix_name text, pix_city text, auto_remind boolean) as $$
  select f.pix_type, f.pix_key, f.pix_name, f.pix_city, f.auto_remind from fee_settings f where f.personal_id = auth.uid();
$$ language sql security definer stable set search_path = public;

create or replace function fee_save_pix(p_type text, p_key text, p_name text, p_city text)
returns void as $$
begin
  if not exists (select 1 from profiles where id = auth.uid() and role = 'personal') then
    raise exception 'NOT_AUTHORIZED';
  end if;
  insert into fee_settings (personal_id, pix_type, pix_key, pix_name, pix_city)
  values (auth.uid(), p_type, p_key, p_name, p_city)
  on conflict (personal_id) do update
    set pix_type = excluded.pix_type, pix_key = excluded.pix_key, pix_name = excluded.pix_name, pix_city = excluded.pix_city;
end;
$$ language plpgsql security definer set search_path = public;

create or replace function fee_set_reminders(p_on boolean)
returns void as $$
begin
  if not exists (select 1 from profiles where id = auth.uid() and role = 'personal') then
    raise exception 'NOT_AUTHORIZED';
  end if;
  insert into fee_settings (personal_id, auto_remind) values (auth.uid(), p_on)
  on conflict (personal_id) do update set auto_remind = excluded.auto_remind;
end;
$$ language plpgsql security definer set search_path = public;

-- Começa a cobrar ou muda valor e dia. O que já venceu, foi pago ou avisado não muda.
create or replace function fee_set(p_student uuid, p_amount_cents integer, p_due_day integer)
returns void as $$
declare
  v_month date := date_trunc('month', fee_today()::timestamp)::date;
begin
  if not exists (
    select 1 from students where id = p_student and personal_id = auth.uid() and profile_id <> auth.uid()
  ) then
    raise exception 'NOT_AUTHORIZED';
  end if;

  insert into student_fees (student_id, personal_id, amount_cents, due_day, start_month)
  values (
    p_student, auth.uid(), p_amount_cents, p_due_day,
    -- Dia que já passou neste mês: a primeira cobrança é a do mês que vem.
    case when fee_due(v_month, p_due_day) >= fee_today() then v_month else (v_month + interval '1 month')::date end
  )
  on conflict (student_id) do update
    set amount_cents = excluded.amount_cents, due_day = excluded.due_day;

  update fee_charges
    set amount_cents = p_amount_cents, due_on = greatest(fee_due(month, p_due_day), fee_today())
    where student_id = p_student and personal_id = auth.uid() and due_on >= fee_today()
      and paid_at is null and waived_at is null and informed_at is null;
  perform fee_prepare(auth.uid());
end;
$$ language plpgsql security definer set search_path = public;

create or replace function fee_stop(p_student uuid)
returns void as $$
begin
  delete from student_fees where student_id = p_student and personal_id = auth.uid();
  delete from fee_charges
    where student_id = p_student and personal_id = auth.uid()
      and paid_at is null and waived_at is null and informed_at is null and due_on >= fee_today();
end;
$$ language plpgsql security definer set search_path = public;

create or replace function fee_students()
returns table (student_id uuid, name text, amount_cents integer, due_day smallint) as $$
  select s.id, p.full_name, f.amount_cents, f.due_day
  from students s
  join profiles p on p.id = s.profile_id
  left join student_fees f on f.student_id = s.id and f.personal_id = s.personal_id
  where s.personal_id = auth.uid() and s.profile_id <> auth.uid()
  order by p.full_name, s.id;
$$ language sql security definer stable set search_path = public;

-- Cobranças de um mês. No mês atual entram também as anteriores ainda em aberto e as
-- do mês que vem que estão perto de vencer.
create or replace function fee_list(p_month date)
returns table (
  id uuid, student_id uuid, name text, phone text, month date, due_on date, amount_cents integer,
  informed_at timestamptz, paid_at timestamptz, waived_at timestamptz
) as $$
begin
  perform fee_prepare(auth.uid());
  return query
    select c.id, c.student_id, p.full_name, case when s.personal_id = c.personal_id then p.phone end,
      c.month, c.due_on, c.amount_cents, c.informed_at, c.paid_at, c.waived_at
    from fee_charges c
    left join students s on s.id = c.student_id
    left join profiles p on p.id = s.profile_id
    where c.personal_id = auth.uid()
      and (
        c.month = p_month
        or (p_month = date_trunc('month', fee_today()::timestamp)::date
            and (c.month > p_month or (c.paid_at is null and c.waived_at is null)))
      )
    order by c.due_on, p.full_name, c.id;
end;
$$ language plpgsql security definer set search_path = public;

create or replace function fee_mark(p_charge uuid, p_action text)
returns void as $$
begin
  if p_action not in ('pago', 'dispensar', 'desfazer') then
    raise exception 'INVALID_ACTION';
  end if;
  update fee_charges set
    paid_at = case when p_action = 'pago' then coalesce(paid_at, now()) end,
    waived_at = case when p_action = 'dispensar' then now() end,
    informed_at = case when p_action = 'desfazer' and paid_at is null and waived_at is null then null else informed_at end
  where id = p_charge and personal_id = auth.uid();
  if not found then
    raise exception 'NOT_AUTHORIZED';
  end if;
end;
$$ language plpgsql security definer set search_path = public;

-- Para o início do personal.
create or replace function fee_overview()
returns table (late integer, informed integer) as $$
begin
  perform fee_prepare(auth.uid());
  return query
    select (count(*) filter (where c.informed_at is null and c.due_on < fee_today()))::integer,
      (count(*) filter (where c.informed_at is not null))::integer
    from fee_charges c
    where c.personal_id = auth.uid() and c.paid_at is null and c.waived_at is null;
end;
$$ language plpgsql security definer set search_path = public;

-- ---------- ALUNO ----------
-- Só as cobranças do personal atual. null = este aluno não tem mensalidade no app.
create or replace function fee_mine()
returns jsonb as $$
declare
  v_student uuid;
  v_personal uuid;
begin
  select s.id, s.personal_id into v_student, v_personal
  from students s join profiles p on p.id = s.profile_id and p.personal_id = s.personal_id
  where s.profile_id = auth.uid() and s.personal_id <> s.profile_id;
  if v_student is null
    or not exists (select 1 from student_fees where student_id = v_student and personal_id = v_personal
      union all select 1 from fee_charges where student_id = v_student and personal_id = v_personal) then
    return null;
  end if;

  perform fee_prepare(v_personal);
  return jsonb_build_object(
    'personal_name', (select full_name from profiles where id = v_personal),
    'amount_cents', (select amount_cents from student_fees where student_id = v_student and personal_id = v_personal),
    'due_day', (select due_day from student_fees where student_id = v_student and personal_id = v_personal),
    'pix', (
      select jsonb_build_object('type', pix_type, 'key', pix_key, 'name', pix_name, 'city', pix_city)
      from fee_settings where personal_id = v_personal and pix_key is not null
    ),
    'charges', (
      select coalesce(jsonb_agg(to_jsonb(x) order by x.due_on desc), '[]'::jsonb)
      from (
        select id, month, due_on, amount_cents, informed_at, paid_at, waived_at
        from fee_charges where student_id = v_student and personal_id = v_personal
        order by due_on desc limit 24
      ) x
    )
  );
end;
$$ language plpgsql security definer set search_path = public;

create or replace function fee_inform(p_charge uuid)
returns void as $$
begin
  update fee_charges c set informed_at = now()
  from students s
  where c.id = p_charge and s.id = c.student_id and s.profile_id = auth.uid() and s.personal_id = c.personal_id
    and c.paid_at is null and c.waived_at is null and c.informed_at is null;
  if not found then
    raise exception 'NOT_AUTHORIZED';
  end if;
end;
$$ language plpgsql security definer set search_path = public;

-- ---------- LEMBRETE NO CELULAR ----------
-- Quem lembrar hoje: 2 dias antes, no dia e 3 dias depois. Fica de fora quem já pagou
-- ou avisou, quem desligou os lembretes e aluno de personal que desligou os dele.
create or replace function fee_reminders()
returns table (charge_id uuid, profile_id uuid, personal_name text, days integer) as $$
begin
  perform fee_prepare();
  return query
    select c.id, s.profile_id, p.full_name, c.due_on - fee_today()
    from fee_charges c
    join students s on s.id = c.student_id and s.personal_id = c.personal_id
    join profiles p on p.id = c.personal_id
    left join fee_settings f on f.personal_id = c.personal_id
    left join push_prefs pp on pp.profile_id = s.profile_id
    where c.paid_at is null and c.waived_at is null and c.informed_at is null
      and c.due_on - fee_today() in (2, 0, -3)
      and coalesce(f.auto_remind, true) and coalesce(pp.reminders, true)
    order by c.id;
end;
$$ language plpgsql security definer set search_path = public;

revoke all on function
  fee_today(), fee_due(date, integer), fee_prepare(uuid), fee_on_unlink(), fee_settings_mine(),
  fee_save_pix(text, text, text, text), fee_set_reminders(boolean), fee_set(uuid, integer, integer), fee_stop(uuid),
  fee_students(), fee_list(date), fee_mark(uuid, text), fee_overview(), fee_mine(), fee_inform(uuid), fee_reminders()
from public, anon, authenticated;
grant execute on function
  fee_settings_mine(), fee_save_pix(text, text, text, text), fee_set_reminders(boolean), fee_set(uuid, integer, integer),
  fee_stop(uuid), fee_students(), fee_list(date), fee_mark(uuid, text), fee_overview(), fee_mine(), fee_inform(uuid)
to authenticated;
grant execute on function fee_reminders() to service_role;
