-- =========================================================
-- MFIT CLONE — SCHEMA + RLS
-- Rode este script no SQL Editor do Supabase (projeto novo)
-- =========================================================

create extension if not exists "uuid-ossp";

-- ---------------------------------------------------------
-- ENUMS
-- ---------------------------------------------------------
create type user_role as enum ('personal', 'aluno');
create type plan_type as enum ('free', 'pro', 'premium');
create type invite_status as enum ('pending', 'accepted', 'expired');
create type anamnese_status as enum ('pending', 'completed');
-- Periodização (ver migration 008)
create type training_goal as enum ('emagrecimento', 'hipertrofia', 'forca', 'condicionamento');
create type experience_level as enum ('iniciante', 'intermediario', 'avancado');
create type cycle_status as enum ('draft', 'active', 'completed', 'paused');
create type mesocycle_focus as enum ('adaptacao', 'hipertrofia', 'forca', 'deload');
create type microcycle_status as enum ('upcoming', 'current', 'done', 'skipped');

-- ---------------------------------------------------------
-- PROFILES (1:1 com auth.users)
-- ---------------------------------------------------------
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role user_role not null default 'aluno',
  full_name text,
  email text not null,
  avatar_url text,
  photo_name text, -- arquivo em profile-photos; só o servidor grava (ver migration 031)
  -- Preenchido apenas quando role = 'aluno': personal responsável
  personal_id uuid references profiles(id) on delete set null,
  stripe_customer_id text,
  stripe_subscription_id text,
  plan plan_type not null default 'free',
  plan_price numeric(10,2) not null default 49.90, -- mantido por compatibilidade; preços reais vêm de src/lib/plans.ts
  phone text, -- usado no botão "chamar no WhatsApp"
  bio text, -- usado na página pública do personal
  brand_color text, -- marca própria: cor de destaque exibida para os alunos deste personal
  brand_logo_url text, -- marca própria: logo exibida no lugar do wordmark TreinaPro
  public_slug text unique, -- usado na URL pública /p/[slug]
  is_public_page_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_profiles_personal_id on profiles(personal_id);

-- ---------------------------------------------------------
-- INVITES — token único gerado pelo personal para cadastro do aluno
-- ---------------------------------------------------------
create table invites (
  id uuid primary key default uuid_generate_v4(),
  personal_id uuid not null references profiles(id) on delete cascade,
  token text not null unique,
  email text,
  status invite_status not null default 'pending',
  expires_at timestamptz not null default (now() + interval '7 days'),
  created_at timestamptz not null default now()
);

create index idx_invites_token on invites(token);

-- ---------------------------------------------------------
-- STUDENTS — vínculo formal personal <-> aluno
-- ---------------------------------------------------------
create table students (
  id uuid primary key default uuid_generate_v4(),
  personal_id uuid not null references profiles(id) on delete cascade,
  profile_id uuid not null references profiles(id) on delete cascade,
  status text not null default 'active', -- active | inactive | invited
  notes text, -- anotações fixas: lesões, medicamentos, etc.
  created_at timestamptz not null default now(),
  unique (personal_id, profile_id)
);

create index idx_students_personal_id on students(personal_id);
create index idx_students_profile_id on students(profile_id);

-- ---------------------------------------------------------
-- ANAMNESE TEMPLATES (PAR-Q, padrão, personalizados)
-- ---------------------------------------------------------
create table anamnese_templates (
  id uuid primary key default uuid_generate_v4(),
  personal_id uuid references profiles(id) on delete cascade, -- null = template global do sistema
  name text not null,
  questions jsonb not null default '[]',
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);

create table anamneses (
  id uuid primary key default uuid_generate_v4(),
  student_id uuid not null references students(id) on delete cascade,
  template_id uuid references anamnese_templates(id) on delete set null,
  questions jsonb not null default '[]',
  answers jsonb not null default '{}',
  status anamnese_status not null default 'pending',
  sent_at timestamptz not null default now(),
  completed_at timestamptz
);

create index idx_anamneses_student_id on anamneses(student_id);

-- ---------------------------------------------------------
-- ASSESSMENTS (avaliações: morfológica, postural, neuromotora)
-- ---------------------------------------------------------
create table assessments (
  id uuid primary key default uuid_generate_v4(),
  student_id uuid not null references students(id) on delete cascade,
  type text not null, -- 'morfologica' | 'postural' | 'neuromotora' | 'fotos'
  data jsonb not null default '{}', -- medidas, dobras, %gordura, etc.
  images text[] not null default '{}', -- paths no Storage
  requested boolean not null default false, -- true = personal pediu upload ao aluno
  created_by uuid references profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index idx_assessments_student_id on assessments(student_id);

-- ---------------------------------------------------------
-- EXERCISES (biblioteca)
-- ---------------------------------------------------------
create table exercises (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  video_url text,
  category text, -- 'peito', 'costas', 'perna', 'ombro', 'core', etc.
  muscle_group text,
  equipment text,
  instructions text,
  is_public boolean not null default true, -- base pública (1800+) vs. exercício próprio do personal
  created_by uuid references profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index idx_exercises_category on exercises(category);
create index idx_exercises_created_by on exercises(created_by);

-- ---------------------------------------------------------
-- WORKOUTS (rotinas de treino)
-- ---------------------------------------------------------
create table workouts (
  id uuid primary key default uuid_generate_v4(),
  personal_id uuid not null references profiles(id) on delete cascade,
  student_id uuid not null references students(id) on delete cascade,
  name text not null,
  start_date date,
  end_date date,
  -- days: [{ key: 'A', label: 'Treino A - Peito/Tríceps', exercises: [{ exercise_id, sets, reps, rest_seconds, notes, order }] }]
  days jsonb not null default '[]',
  is_extra boolean not null default false, -- treino avulso fora da rotina vigente
  is_active boolean not null default true,
  microcycle_id uuid, -- FK adicionada após microcycles existir (ver abaixo); liga a ficha à semana do plano
  created_at timestamptz not null default now()
);

create index idx_workouts_student_id on workouts(student_id);
create index idx_workouts_personal_id on workouts(personal_id);
create index idx_workouts_microcycle_id on workouts(microcycle_id);

-- ---------------------------------------------------------
-- WORKOUT LOGS (feedback pós-treino)
-- ---------------------------------------------------------
create table workout_logs (
  id uuid primary key default uuid_generate_v4(),
  workout_id uuid not null references workouts(id) on delete cascade,
  student_id uuid not null references students(id) on delete cascade,
  day_key text, -- referencia o dia dentro de workouts.days
  completed_at timestamptz not null default now(),
  pse smallint check (pse between 0 and 10),
  comment text,
  duration_seconds integer, -- tempo do treino (cronômetro do runner); ver migration 014
  loads jsonb default '{}' -- cargas realizadas por exercício, para gráficos de evolução
);

create index idx_workout_logs_student_id on workout_logs(student_id);
create index idx_workout_logs_workout_id on workout_logs(workout_id);

-- ---------------------------------------------------------
-- MESSAGES (chat simples personal <-> aluno)
-- ---------------------------------------------------------
create table messages (
  id uuid primary key default uuid_generate_v4(),
  sender_id uuid not null references profiles(id) on delete cascade,
  receiver_id uuid not null references profiles(id) on delete cascade,
  text text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index idx_messages_conversation on messages(sender_id, receiver_id, created_at);

-- ---------------------------------------------------------
-- PERIODIZAÇÃO (ver migration 008 para detalhes/comentários)
-- Macrociclo -> Mesociclo -> Microciclo -> workouts.microcycle_id
-- ---------------------------------------------------------
create table training_plans (
  id uuid primary key default uuid_generate_v4(),
  personal_id uuid not null references profiles(id) on delete cascade,
  student_id uuid not null references students(id) on delete cascade,
  name text not null default 'Plano de treino',
  goal training_goal not null,
  experience experience_level not null,
  weekly_frequency smallint not null default 3 check (weekly_frequency between 1 and 7),
  session_minutes smallint,
  restrictions text,
  start_date date not null,
  end_date date,
  status cycle_status not null default 'draft',
  created_at timestamptz not null default now()
);

create index idx_training_plans_student_id on training_plans(student_id);
create index idx_training_plans_personal_id on training_plans(personal_id);
create unique index uniq_active_plan_per_student on training_plans(student_id) where status = 'active';

create table mesocycles (
  id uuid primary key default uuid_generate_v4(),
  plan_id uuid not null references training_plans(id) on delete cascade,
  ord smallint not null,
  focus mesocycle_focus not null,
  planned_weeks smallint not null default 4 check (planned_weeks between 1 and 8),
  start_date date not null,
  end_date date not null,
  status cycle_status not null default 'draft',
  target_volume numeric(4,2) not null default 1.0,
  target_intensity numeric(4,2) not null default 1.0,
  created_at timestamptz not null default now(),
  unique (plan_id, ord)
);

create index idx_mesocycles_plan_id on mesocycles(plan_id);

create table microcycles (
  id uuid primary key default uuid_generate_v4(),
  mesocycle_id uuid not null references mesocycles(id) on delete cascade,
  week_number smallint not null,
  start_date date not null,
  end_date date not null,
  status microcycle_status not null default 'upcoming',
  volume_multiplier numeric(4,2) not null default 1.0,
  intensity_multiplier numeric(4,2) not null default 1.0,
  created_at timestamptz not null default now(),
  unique (mesocycle_id, week_number)
);

create index idx_microcycles_mesocycle_id on microcycles(mesocycle_id);

-- FK de workouts.microcycle_id (declarada aqui pois microcycles precisa existir antes)
alter table workouts
  add constraint workouts_microcycle_id_fkey
  foreign key (microcycle_id) references microcycles(id) on delete set null;

-- ---------------------------------------------------------
-- DESAFIOS (ver migration 009)
-- ---------------------------------------------------------
create table challenges (
  id uuid primary key default uuid_generate_v4(),
  personal_id uuid not null references profiles(id) on delete cascade,
  name text not null,
  description text,
  start_date date not null,
  end_date date not null,
  created_at timestamptz not null default now()
);

create index idx_challenges_personal_id on challenges(personal_id);

create table challenge_participants (
  id uuid primary key default uuid_generate_v4(),
  challenge_id uuid not null references challenges(id) on delete cascade,
  student_id uuid not null references students(id) on delete cascade,
  joined_at timestamptz not null default now(),
  unique (challenge_id, student_id)
);

create index idx_challenge_participants_challenge_id on challenge_participants(challenge_id);
create index idx_challenge_participants_student_id on challenge_participants(student_id);

-- ---------------------------------------------------------
-- MODELOS DE TREINO (ver migration 012)
-- ---------------------------------------------------------
create table workout_templates (
  id uuid primary key default uuid_generate_v4(),
  personal_id uuid not null references profiles(id) on delete cascade,
  name text not null,
  days jsonb not null default '[]',
  created_at timestamptz not null default now()
);

create index idx_workout_templates_personal_id on workout_templates(personal_id);

-- ---------------------------------------------------------
-- PUSH SUBSCRIPTIONS (ver migration 013)
-- ---------------------------------------------------------
create table push_subscriptions (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references profiles(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

create index idx_push_subscriptions_user_id on push_subscriptions(user_id);

-- =========================================================
-- FUNÇÃO: limite de alunos por plano
-- free: 1 aluno · pro e premium: ilimitado
-- Mantenha os números abaixo sincronizados com PLAN_TIERS em src/lib/plans.ts
-- =========================================================
create or replace function enforce_student_plan_limit()
returns trigger as $$
declare
  v_plan plan_type;
  v_count integer;
  v_limit integer;
begin
  select plan into v_plan from profiles where id = new.personal_id;

  v_limit := case v_plan
    when 'free' then 1
    else null -- pro e premium: sem limite
  end;

  if v_limit is not null then
    select count(*) into v_count from students where personal_id = new.personal_id;
    if v_count >= v_limit then
      raise exception 'PLAN_LIMIT_REACHED: faça upgrade de plano para adicionar mais alunos';
    end if;
  end if;

  return new;
end;
$$ language plpgsql security definer;

create trigger trg_enforce_student_plan_limit
  before insert on students
  for each row execute function enforce_student_plan_limit();

-- =========================================================
-- updated_at automático em profiles
-- =========================================================
create or replace function set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger trg_profiles_updated_at
  before update on profiles
  for each row execute function set_updated_at();

-- =========================================================
-- ROW LEVEL SECURITY
-- =========================================================
alter table profiles enable row level security;
alter table invites enable row level security;
alter table students enable row level security;
alter table anamnese_templates enable row level security;
alter table anamneses enable row level security;
alter table assessments enable row level security;
alter table exercises enable row level security;
alter table workouts enable row level security;
alter table workout_logs enable row level security;
alter table messages enable row level security;

-- Helper: verifica se o usuário autenticado é o personal responsável pelo aluno (student_id)
create or replace function is_personal_of_student(p_student_id uuid)
returns boolean as $$
  select exists (
    select 1 from students s
    where s.id = p_student_id and s.personal_id = auth.uid()
  );
$$ language sql security definer stable;

-- Helper: verifica se o usuário autenticado É o aluno (profile_id do vínculo student_id)
create or replace function is_owner_of_student(p_student_id uuid)
returns boolean as $$
  select exists (
    select 1 from students s
    where s.id = p_student_id and s.profile_id = auth.uid()
  );
$$ language sql security definer stable;

-- Helper: retorna o personal_id do usuário autenticado (SECURITY DEFINER contorna a
-- RLS na consulta interna). Sem isso, a policy abaixo faria uma subquery em `profiles`
-- dentro da própria policy de `profiles`, o que o Postgres trata como recursão e trava
-- a consulta (erro "infinite recursion detected in policy for relation profiles").
create or replace function my_personal_id()
returns uuid as $$
  select personal_id from profiles where id = auth.uid();
$$ language sql security definer stable;

-- ---------- PROFILES ----------
create policy "profiles_select_own_or_related"
  on profiles for select
  using (
    id = auth.uid()
    or personal_id = auth.uid()
    or id = my_personal_id()
  );

create policy "profiles_update_own"
  on profiles for update
  using (id = auth.uid())
  with check (id = auth.uid());

create policy "profiles_insert_own"
  on profiles for insert
  with check (
    id = auth.uid()
    and plan = 'free'
    and personal_id is null
    and stripe_customer_id is null
    and stripe_subscription_id is null
  );

-- A RLS limita a LINHA; estes grants limitam as COLUNAS (ver migration 015).
-- plan, role, personal_id e stripe_* só mudam pelo servidor, com a service role.
-- Coluna nova nasce bloqueada: se o usuário puder editá-la, inclua no grant de update.
revoke insert, update, delete, truncate on profiles from anon, authenticated;
grant insert (id, role, full_name, email, avatar_url, plan) on profiles to authenticated;
grant update (
  full_name, avatar_url, phone, bio,
  brand_color, brand_logo_url, public_slug, is_public_page_enabled
) on profiles to authenticated;

-- View pública e segura para a página /p/[slug]: expõe só as colunas necessárias
-- (nunca stripe_customer_id, e-mail, etc.), e só quando o personal ativou a opção.
-- Views não herdam RLS da tabela por padrão, então isso funciona mesmo para
-- visitantes anônimos, sem precisar abrir uma policy de SELECT pública em `profiles`.
create view public_personal_profiles as
  select id, full_name, avatar_url, bio, phone, brand_color, brand_logo_url, public_slug
  from profiles
  where is_public_page_enabled = true and public_slug is not null
    and plan = 'premium';

-- Somente leitura: a view ignora a RLS e o Supabase concede escrita por padrão.
revoke all on public_personal_profiles from anon, authenticated;
grant select on public_personal_profiles to anon, authenticated;

-- ---------- INVITES ----------
create policy "invites_all_personal_owns"
  on invites for all
  using (personal_id = auth.uid())
  with check (personal_id = auth.uid());

-- Sem policy pública de SELECT aqui de propósito: com `using (true)`, qualquer
-- pessoa (sem login) conseguiria listar TODOS os convites de TODOS os personais
-- via API REST direta do Supabase (tokens, e-mails, tudo), não só o convite do
-- link que ela tem. A checagem por token acontece em GET /api/invites/[token],
-- que usa o client admin no servidor e devolve só os campos necessários.

-- ---------- STUDENTS ----------
create policy "students_all_personal_owns"
  on students for all
  using (personal_id = auth.uid())
  with check (personal_id = auth.uid());

create policy "students_select_own_record"
  on students for select
  using (profile_id = auth.uid());

-- O vínculo só é criado pelo servidor, no aceite do convite (ver migration 017).
-- Pelo app, o personal edita apenas as anotações.
revoke insert, update, truncate on students from anon, authenticated;
grant update (notes) on students to authenticated;

-- ---------- ANAMNESE TEMPLATES ----------
create policy "templates_select_own_or_global"
  on anamnese_templates for select
  using (personal_id = auth.uid() or personal_id is null);

create policy "templates_modify_own"
  on anamnese_templates for insert
  with check (personal_id = auth.uid());

create policy "templates_update_own"
  on anamnese_templates for update
  using (personal_id = auth.uid());

create policy "templates_delete_own"
  on anamnese_templates for delete
  using (personal_id = auth.uid());

-- ---------- ANAMNESES ----------
create policy "anamneses_personal_full_access"
  on anamneses for all
  using (is_personal_of_student(student_id))
  with check (is_personal_of_student(student_id));

create policy "anamneses_aluno_select"
  on anamneses for select
  using (is_owner_of_student(student_id));

create policy "anamneses_aluno_update_answers"
  on anamneses for update
  using (is_owner_of_student(student_id))
  with check (is_owner_of_student(student_id));

-- ---------- ASSESSMENTS ----------
create policy "assessments_personal_full_access"
  on assessments for all
  using (is_personal_of_student(student_id))
  with check (is_personal_of_student(student_id));

create policy "assessments_aluno_select"
  on assessments for select
  using (is_owner_of_student(student_id));

create policy "assessments_aluno_insert"
  on assessments for insert
  with check (is_owner_of_student(student_id));

-- Sem esta policy, o aluno não conseguia preencher a avaliação solicitada pelo personal
-- (o personal cria a linha com requested=true; o aluno precisa de UPDATE para anexar
-- fotos/medidas depois).
create policy "assessments_aluno_update"
  on assessments for update
  using (is_owner_of_student(student_id))
  with check (is_owner_of_student(student_id));

-- ---------- EXERCISES ----------
create policy "exercises_select_public_or_own"
  on exercises for select
  using (is_public = true or created_by = auth.uid());

create policy "exercises_insert_own"
  on exercises for insert
  with check (created_by = auth.uid());

create policy "exercises_update_own"
  on exercises for update
  using (created_by = auth.uid());

create policy "exercises_delete_own"
  on exercises for delete
  using (created_by = auth.uid());

-- ---------- WORKOUTS ----------
create policy "workouts_personal_full_access"
  on workouts for all
  using (personal_id = auth.uid())
  with check (personal_id = auth.uid());

create policy "workouts_aluno_select"
  on workouts for select
  using (is_owner_of_student(student_id));

-- ---------- WORKOUT LOGS ----------
create policy "workout_logs_personal_select"
  on workout_logs for select
  using (is_personal_of_student(student_id));

create policy "workout_logs_aluno_full_access"
  on workout_logs for all
  using (is_owner_of_student(student_id))
  with check (is_owner_of_student(student_id));

-- ---------- MESSAGES ----------
create policy "messages_participants_select"
  on messages for select
  using (sender_id = auth.uid() or receiver_id = auth.uid());

create policy "messages_sender_insert"
  on messages for insert
  with check (sender_id = auth.uid());

create policy "messages_receiver_update_read"
  on messages for update
  using (receiver_id = auth.uid());

-- ---------- PERIODIZAÇÃO ----------
alter table training_plans enable row level security;
alter table mesocycles enable row level security;
alter table microcycles enable row level security;

create policy "training_plans_personal_full_access"
  on training_plans for all
  using (is_personal_of_student(student_id))
  with check (is_personal_of_student(student_id));

create policy "training_plans_aluno_select"
  on training_plans for select
  using (is_owner_of_student(student_id));

create or replace function is_personal_of_plan(p_plan_id uuid)
returns boolean as $$
  select exists (
    select 1 from training_plans tp
    where tp.id = p_plan_id and is_personal_of_student(tp.student_id)
  );
$$ language sql security definer stable;

create or replace function is_aluno_of_plan(p_plan_id uuid)
returns boolean as $$
  select exists (
    select 1 from training_plans tp
    where tp.id = p_plan_id and is_owner_of_student(tp.student_id)
  );
$$ language sql security definer stable;

create policy "mesocycles_personal_full_access"
  on mesocycles for all
  using (is_personal_of_plan(plan_id))
  with check (is_personal_of_plan(plan_id));

create policy "mesocycles_aluno_select"
  on mesocycles for select
  using (is_aluno_of_plan(plan_id));

create or replace function is_personal_of_mesocycle(p_mesocycle_id uuid)
returns boolean as $$
  select exists (
    select 1 from mesocycles m
    where m.id = p_mesocycle_id and is_personal_of_plan(m.plan_id)
  );
$$ language sql security definer stable;

create or replace function is_aluno_of_mesocycle(p_mesocycle_id uuid)
returns boolean as $$
  select exists (
    select 1 from mesocycles m
    where m.id = p_mesocycle_id and is_aluno_of_plan(m.plan_id)
  );
$$ language sql security definer stable;

create policy "microcycles_personal_full_access"
  on microcycles for all
  using (is_personal_of_mesocycle(mesocycle_id))
  with check (is_personal_of_mesocycle(mesocycle_id));

create policy "microcycles_aluno_select"
  on microcycles for select
  using (is_aluno_of_mesocycle(mesocycle_id));

-- RPC: cria plano completo numa transação (ver migration 008)
create or replace function create_training_plan(
  p_student_id uuid,
  p_name text,
  p_goal training_goal,
  p_experience experience_level,
  p_weekly_frequency smallint,
  p_session_minutes smallint,
  p_restrictions text,
  p_start_date date,
  p_end_date date,
  p_mesocycles jsonb
) returns uuid as $$
declare
  v_plan_id uuid;
  v_meso jsonb;
  v_meso_id uuid;
  v_micro jsonb;
begin
  if not is_personal_of_student(p_student_id) then
    raise exception 'NOT_AUTHORIZED: você não é o personal deste aluno';
  end if;

  update training_plans set status = 'completed'
    where student_id = p_student_id and status = 'active';

  insert into training_plans (
    personal_id, student_id, name, goal, experience,
    weekly_frequency, session_minutes, restrictions, start_date, end_date, status
  ) values (
    auth.uid(), p_student_id, p_name, p_goal, p_experience,
    p_weekly_frequency, p_session_minutes, p_restrictions, p_start_date, p_end_date, 'active'
  ) returning id into v_plan_id;

  for v_meso in select * from jsonb_array_elements(p_mesocycles)
  loop
    insert into mesocycles (
      plan_id, ord, focus, planned_weeks, start_date, end_date, target_volume, target_intensity
    ) values (
      v_plan_id, (v_meso->>'ord')::smallint, (v_meso->>'focus')::mesocycle_focus,
      (v_meso->>'planned_weeks')::smallint, (v_meso->>'start_date')::date, (v_meso->>'end_date')::date,
      (v_meso->>'target_volume')::numeric, (v_meso->>'target_intensity')::numeric
    ) returning id into v_meso_id;

    for v_micro in select * from jsonb_array_elements(v_meso->'microcycles')
    loop
      insert into microcycles (
        mesocycle_id, week_number, start_date, end_date, volume_multiplier, intensity_multiplier
      ) values (
        v_meso_id, (v_micro->>'week_number')::smallint, (v_micro->>'start_date')::date,
        (v_micro->>'end_date')::date, (v_micro->>'volume_multiplier')::numeric,
        (v_micro->>'intensity_multiplier')::numeric
      );
    end loop;
  end loop;

  return v_plan_id;
end;
$$ language plpgsql;

-- ---------- DESAFIOS (ver migration 009) ----------
alter table challenges enable row level security;
alter table challenge_participants enable row level security;

-- Helpers SECURITY DEFINER evitam recursão entre as policies (ver migration 010).
create or replace function is_personal_of_challenge(p_challenge_id uuid)
returns boolean as $$
  select exists (
    select 1 from challenges c
    where c.id = p_challenge_id and c.personal_id = auth.uid()
  );
$$ language sql security definer stable;

create or replace function is_participant_of_challenge(p_challenge_id uuid)
returns boolean as $$
  select exists (
    select 1 from challenge_participants cp
    join students s on s.id = cp.student_id
    where cp.challenge_id = p_challenge_id and s.profile_id = auth.uid()
  );
$$ language sql security definer stable;

create policy "challenges_personal_full_access"
  on challenges for all
  using (personal_id = auth.uid())
  with check (personal_id = auth.uid());

create policy "challenges_aluno_select"
  on challenges for select
  using (is_participant_of_challenge(id));

create policy "participants_personal_full_access"
  on challenge_participants for all
  using (is_personal_of_challenge(challenge_id))
  with check (is_personal_of_challenge(challenge_id));

create policy "participants_aluno_select_own"
  on challenge_participants for select
  using (exists (select 1 from students s where s.id = student_id and s.profile_id = auth.uid()));

-- ---------- MODELOS DE TREINO (ver migration 012) ----------
alter table workout_templates enable row level security;

create policy "workout_templates_personal_full_access"
  on workout_templates for all
  using (personal_id = auth.uid())
  with check (personal_id = auth.uid());

-- ---------- PUSH SUBSCRIPTIONS (ver migration 013) ----------
alter table push_subscriptions enable row level security;

create policy "push_subscriptions_own"
  on push_subscriptions for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- ---------- CONSENTIMENTOS (ver migration 018) ----------
create table user_consents (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references profiles(id) on delete cascade,
  kind text not null check (kind in ('termos', 'dados_saude')),
  version text not null,
  accepted_at timestamptz not null default now(),
  revoked_at timestamptz
);

-- No máximo um consentimento vigente por usuário, tipo e versão.
create unique index uniq_user_consents_active
  on user_consents(user_id, kind, version) where revoked_at is null;

alter table user_consents enable row level security;

create policy "user_consents_select_own"
  on user_consents for select
  using (user_id = auth.uid());

-- Só o servidor grava (service role, em /api/consents): assim o usuário não altera datas nem versões.
revoke all on user_consents from anon, authenticated;
grant select on user_consents to authenticated;

create or replace function create_challenge(
  p_name text, p_description text, p_start date, p_end date
) returns uuid as $$
declare v_id uuid;
begin
  insert into challenges (personal_id, name, description, start_date, end_date)
  values (auth.uid(), p_name, p_description, p_start, p_end)
  returning id into v_id;

  insert into challenge_participants (challenge_id, student_id)
  select v_id, s.id from students s
  where s.personal_id = auth.uid() and s.status = 'active';

  return v_id;
end;
$$ language plpgsql;

create or replace function challenge_leaderboard(p_challenge_id uuid)
returns table (student_id uuid, full_name text, avatar_url text, score bigint, place bigint) as $$
  select
    cp.student_id, p.full_name, p.avatar_url,
    count(wl.id) as score,
    rank() over (order by count(wl.id) desc) as place
  from challenge_participants cp
  join challenges c on c.id = cp.challenge_id
  join students s on s.id = cp.student_id
  join profiles p on p.id = s.profile_id
  left join workout_logs wl
    on wl.student_id = cp.student_id
    and (wl.completed_at at time zone 'America/Sao_Paulo')::date between c.start_date and c.end_date
  where cp.challenge_id = p_challenge_id
    and (
      c.personal_id = auth.uid()
      or exists (
        select 1 from challenge_participants cp2
        join students s2 on s2.id = cp2.student_id
        where cp2.challenge_id = p_challenge_id and s2.profile_id = auth.uid()
      )
    )
  group by cp.student_id, p.full_name, p.avatar_url
  order by score desc, p.full_name;
$$ language sql security definer set search_path = public stable;

-- =========================================================
-- RANK POR REGIÃO (ver migration 016 para detalhes/comentários)
-- =========================================================
create table rank_regions (
  id smallint primary key, -- número oficial da região administrativa (RA)
  name text not null unique
);

insert into rank_regions (id, name) values
  (1, 'Plano Piloto'), (2, 'Gama'), (3, 'Taguatinga'), (4, 'Brazlândia'),
  (5, 'Sobradinho'), (6, 'Planaltina'), (7, 'Paranoá'), (8, 'Núcleo Bandeirante'),
  (9, 'Ceilândia'), (10, 'Guará'), (11, 'Cruzeiro'), (12, 'Samambaia'),
  (13, 'Santa Maria'), (14, 'São Sebastião'), (15, 'Recanto das Emas'), (16, 'Lago Sul'),
  (17, 'Riacho Fundo'), (18, 'Lago Norte'), (19, 'Candangolândia'), (20, 'Águas Claras'),
  (21, 'Riacho Fundo II'), (22, 'Sudoeste/Octogonal'), (23, 'Varjão'), (24, 'Park Way'),
  (25, 'SCIA/Estrutural'), (26, 'Sobradinho II'), (27, 'Jardim Botânico'), (28, 'Itapoã'),
  (29, 'SIA'), (30, 'Vicente Pires'), (31, 'Fercal'), (32, 'Sol Nascente/Pôr do Sol'),
  (33, 'Arniqueira'), (34, 'Arapoanga'), (35, 'Água Quente');

-- Participação é opcional. A região é declarada pela pessoa: o app nunca lê GPS.
create table rank_participants (
  profile_id uuid primary key references profiles(id) on delete cascade,
  region_id smallint not null references rank_regions(id),
  display_name text not null check (char_length(display_name) between 2 and 24),
  consent_at timestamptz not null default now(),
  health_consent_at timestamptz, -- aceite próprio para dados do app de saúde (dado sensível, LGPD)
  show_photo boolean not null default false, -- a pessoa quis mostrar a foto no rank (ver migration 031)
  profile_code uuid not null default gen_random_uuid() -- abre o perfil do rank; não é o id da conta
);

create table rank_activities (
  id uuid primary key default uuid_generate_v4(),
  profile_id uuid not null references rank_participants(profile_id) on delete cascade,
  region_id smallint not null references rank_regions(id), -- região no momento do envio
  kind text not null check (kind in ('musculacao', 'aerobico')),
  started_at timestamptz not null,
  ended_at timestamptz not null check (ended_at > started_at),
  -- A mesma atividade só vale uma vez, inclusive entre contas: impede usar um
  -- celular ou relógio para pontuar em vários cadastros.
  unique (started_at, ended_at, kind)
);

create index idx_rank_activities_profile_id on rank_activities(profile_id, started_at);

create table rank_medals (
  id uuid primary key default uuid_generate_v4(),
  profile_id uuid not null references rank_participants(profile_id) on delete cascade,
  season date not null, -- primeiro dia do mês
  kind text not null check (kind in ('geral', 'regiao', 'aerobico', 'musculacao', 'constancia', 'regiao_campea')),
  place smallint not null check (place between 1 and 3),
  region_id smallint not null references rank_regions(id),
  unique (profile_id, season, kind)
);

create table rank_closed_seasons (
  season date primary key,
  closed_at timestamptz not null default now()
);

-- Quem pagou a taxa do mês. DESLIGADO nesta versão: nada no app grava aqui.
-- Só o servidor (service role) poderá gravar, quando a questão legal estiver resolvida.
create table rank_prize_entries (
  profile_id uuid not null references rank_participants(profile_id) on delete cascade,
  season date not null,
  paid_at timestamptz not null,
  primary key (profile_id, season)
);

alter table rank_regions enable row level security;
alter table rank_participants enable row level security;
alter table rank_activities enable row level security;
alter table rank_medals enable row level security;
alter table rank_closed_seasons enable row level security;
alter table rank_prize_entries enable row level security;

create policy "rank_regions_select" on rank_regions for select to authenticated using (true);
create policy "rank_participants_select_own" on rank_participants for select using (profile_id = auth.uid());
create policy "rank_activities_select_own" on rank_activities for select using (profile_id = auth.uid());
create policy "rank_medals_select_own" on rank_medals for select using (profile_id = auth.uid());
-- rank_closed_seasons e rank_prize_entries: sem policy, só service role.

-- O Supabase concede tudo a anon/authenticated por padrão; aqui fica só leitura.
revoke all on rank_regions, rank_participants, rank_activities, rank_medals,
  rank_closed_seasons, rank_prize_entries from anon, authenticated;
grant select on rank_regions, rank_participants, rank_activities, rank_medals to authenticated;

-- ---------- PARTICIPAÇÃO ----------
create or replace function rank_join(p_region_id smallint, p_display_name text)
returns void as $$
declare
  v_name text := regexp_replace(btrim(p_display_name), '\s+', ' ', 'g');
  v_current smallint;
begin
  if not exists (select 1 from profiles where id = auth.uid() and role = 'aluno') then
    raise exception 'NOT_AUTHORIZED: o rank é para alunos';
  end if;

  select region_id into v_current from rank_participants where profile_id = auth.uid() for update;

  -- Trocar de região no meio do mês deixaria a pessoa escolher onde é mais fácil ganhar.
  if v_current is distinct from p_region_id and exists (
    select 1 from rank_activities
    where profile_id = auth.uid()
      and started_at >= date_trunc('month', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo'
  ) then
    raise exception 'REGION_LOCKED: você já treinou neste mês; a região pode ser trocada no mês que vem';
  end if;

  insert into rank_participants (profile_id, region_id, display_name)
  values (auth.uid(), p_region_id, v_name)
  on conflict (profile_id) do update
    set region_id = excluded.region_id, display_name = excluded.display_name;
end;
$$ language plpgsql security definer set search_path = public;

-- Sair apaga atividades do rank e medalhas (a exclusão cascateia).
create or replace function rank_leave()
returns void as $$
  delete from rank_participants where profile_id = auth.uid();
$$ language sql security definer set search_path = public;

-- ---------- ENVIO DO APP DE SAÚDE ----------
-- Aceite (ou retirada) do uso dos dados do app de saúde.
create or replace function rank_health_consent(p_accept boolean)
returns void as $$
  update rank_participants
  set health_consent_at = case when p_accept then coalesce(health_consent_at, now()) end
  where profile_id = auth.uid();
$$ language sql security definer set search_path = public;

-- p_items: [{ "kind", "start", "end" }]. Devolve quantas atividades novas entraram.
-- Reenviar é seguro: repetidas são ignoradas, e a pontuação une horários sobrepostos.
create or replace function rank_sync(p_items jsonb)
returns integer as $$
declare
  v_me rank_participants;
  v_count integer;
begin
  select * into v_me from rank_participants where profile_id = auth.uid() for update;
  if v_me.profile_id is null or v_me.health_consent_at is null then return 0; end if;
  if jsonb_array_length(p_items) > 500 then
    raise exception 'TOO_MANY_ITEMS: envie até 500 atividades por vez';
  end if;

  insert into rank_activities (profile_id, region_id, kind, started_at, ended_at)
  select v_me.profile_id, v_me.region_id, i.kind, i.start, i."end"
  from jsonb_to_recordset(p_items) as i(kind text, start timestamptz, "end" timestamptz)
  where i.kind in ('musculacao', 'aerobico')
    and i."end" > i.start
    and i."end" <= i.start + interval '6 hours'
    and i."end" <= now()
    and i.start >= now() - interval '8 days'
    and i.start >= v_me.consent_at -- nada de antes de entrar no rank
    and not exists (
      select 1 from rank_closed_seasons c
      where c.season = date_trunc('month', i.start at time zone 'America/Sao_Paulo')::date
    )
    -- caminhada ainda crescendo tem fim diferente a cada envio; o início denuncia a cópia
    and not exists (
      select 1 from rank_activities o
      where o.started_at = i.start and o.kind = i.kind and o.profile_id <> v_me.profile_id
    )
  on conflict do nothing;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$ language plpgsql security definer set search_path = public;

-- ---------- PONTUAÇÃO (interna) ----------
create or replace function rank_minutes(p_periods tstzmultirange)
returns integer as $$
  select coalesce(floor(sum(extract(epoch from upper(r) - lower(r))) / 60), 0)::integer
  from unnest(p_periods) r;
$$ language sql immutable set search_path = public;

create or replace function rank_scores(p_season date)
returns table (
  profile_id uuid, region_id smallint, points integer, active_days integer,
  minutes integer, aerobic_minutes integer, strength_minutes integer
) as $$
  -- range_agg une horários sobrepostos: relógio e celular registrando a mesma
  -- corrida contam uma vez só.
  with activity as (
    select a.profile_id, a.region_id, a.kind,
      (a.started_at at time zone 'America/Sao_Paulo')::date as day,
      tstzrange(a.started_at, a.ended_at) as period
    from rank_activities a
    where a.started_at >= date_trunc('month', p_season::timestamp) at time zone 'America/Sao_Paulo'
      and a.started_at < (date_trunc('month', p_season::timestamp) + interval '1 month') at time zone 'America/Sao_Paulo'
  ), daily as (
    select profile_id, region_id, day,
      rank_minutes(range_agg(period)) as total,
      rank_minutes(range_agg(period) filter (where kind = 'aerobico')) as aerobic,
      rank_minutes(range_agg(period) filter (where kind = 'musculacao')) as strength
    from activity
    group by 1, 2, 3
  ), scored as (
    select d.*, 40 + least(d.total, 60) as day_points,
      row_number() over (partition by d.profile_id, date_trunc('week', d.day::timestamp) order by d.total desc, d.day) as week_pos
    from daily d
    where d.total >= 20
  )
  select
    profile_id, region_id,
    coalesce(sum(day_points) filter (where week_pos <= 5), 0)::integer,
    count(*)::integer,
    sum(least(total, 60))::integer,
    sum(least(aerobic, 60))::integer,
    sum(least(strength, 60))::integer
  from scored
  group by profile_id, region_id;
$$ language sql security definer stable set search_path = public;

-- Nota da região: média por participante, puxada para a média do DF como se a
-- região tivesse mais 10 pessoas medianas. Assim uma região com 5 pessoas muito
-- ativas não passa na frente de outra com 200 só por ser pequena.
-- Com menos de 5 participantes a região não é divulgada (privacidade).
create or replace function rank_region_scores(p_season date)
returns table (region_id smallint, participants integer, score numeric, place integer) as $$
  with totals as (
    select s.region_id, count(*)::integer as n, sum(s.points)::numeric as pts
    from rank_scores(p_season) s group by s.region_id
  ), df as (
    select sum(pts) / sum(n) as avg_points from totals
  )
  select t.region_id, t.n, round((t.pts + 10 * df.avg_points) / (t.n + 10), 1),
    (rank() over (order by round((t.pts + 10 * df.avg_points) / (t.n + 10), 1) desc))::integer
  from totals t cross join df
  where t.n >= 5;
$$ language sql security definer stable set search_path = public;

-- ---------- LEITURA PELO APP ----------
-- Todas as 35 regiões; as que não têm 5 participantes voltam sem números.
create or replace function rank_region_board(p_season date)
returns table (region_id smallint, name text, participants integer, score numeric, place integer) as $$
  select r.id, r.name, s.participants, s.score, s.place
  from rank_regions r
  left join rank_region_scores(p_season) s on s.region_id = r.id
  where auth.uid() is not null
  order by s.place nulls last, r.name;
$$ language sql security definer stable set search_path = public;

-- Rank de pessoas: DF inteiro (p_region_id null) ou uma região. Devolve os 50
-- primeiros e a própria pessoa. Nunca devolve id, nome real ou e-mail.
-- in_prize marca quem pagou a taxa do mês; p_prize_only refaz as posições só entre eles.
-- Em região com menos de 5 participantes, a pessoa só vê a própria linha.
create or replace function rank_leaderboard(
  p_season date, p_region_id smallint default null, p_prize_only boolean default false
)
returns table (
  display_name text, points integer, active_days integer, minutes integer, place integer, is_me boolean, in_prize boolean
) as $$
  with entries as (
    select s.*, e.profile_id is not null as in_prize
    from rank_scores(p_season) s
    left join rank_prize_entries e
      on e.profile_id = s.profile_id and e.season = date_trunc('month', p_season::timestamp)::date
    where p_region_id is null or s.region_id = p_region_id
  ), board as (
    select x.*, (rank() over (order by x.points desc, x.active_days desc, x.minutes desc))::integer as pos,
      (select count(*) from entries) as total
    from entries x
    where not p_prize_only or x.in_prize
  )
  select p.display_name, b.points, b.active_days, b.minutes, b.pos, b.profile_id = auth.uid(), b.in_prize
  from board b
  join rank_participants p on p.profile_id = b.profile_id
  where auth.uid() is not null
    and (b.profile_id = auth.uid() or (b.pos <= 50 and (p_region_id is null or b.total >= 5)))
  order by b.pos, p.display_name;
$$ language sql security definer stable set search_path = public;

-- ---------- FECHAMENTO DO MÊS ----------
-- Grava as medalhas de um mês encerrado. Rodar de novo não duplica nada.
create or replace function rank_close_season(p_season date)
returns integer as $$
declare
  v_season date := date_trunc('month', p_season::timestamp)::date;
  v_count integer;
begin
  if v_season >= date_trunc('month', now() at time zone 'America/Sao_Paulo')::date then
    raise exception 'SEASON_OPEN: o mês ainda não terminou';
  end if;

  insert into rank_closed_seasons (season) values (v_season) on conflict do nothing;
  if not found then return 0; end if;

  insert into rank_medals (profile_id, season, kind, place, region_id)
  with s as (
    select *, count(*) over (partition by region_id) as region_total from rank_scores(v_season)
  ), ranked as (
    select profile_id, region_id, 'geral' as kind,
      rank() over (order by points desc, active_days desc, minutes desc) as place from s
    union all
    select profile_id, region_id, 'regiao',
      rank() over (partition by region_id order by points desc, active_days desc, minutes desc) from s where region_total >= 5
    union all
    select profile_id, region_id, 'aerobico', rank() over (order by aerobic_minutes desc) from s where aerobic_minutes > 0
    union all
    select profile_id, region_id, 'musculacao', rank() over (order by strength_minutes desc) from s where strength_minutes > 0
    union all
    select profile_id, region_id, 'constancia', 1 from s where active_days >= 12
    union all
    select s.profile_id, s.region_id, 'regiao_campea', 1
      from s join rank_region_scores(v_season) r on r.region_id = s.region_id and r.place = 1
  )
  select profile_id, v_season, kind, place::smallint, region_id from ranked where place <= 3;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$ language plpgsql security definer set search_path = public;

-- Classificação para o prêmio: só quem pagou a taxa do mês. DESLIGADO: não é
-- chamada pelo app e só o service role executa.
create or replace function rank_prize_standings(p_season date)
returns table (profile_id uuid, points integer, place integer) as $$
  select s.profile_id, s.points,
    (rank() over (order by s.points desc, s.active_days desc, s.minutes desc))::integer
  from rank_scores(p_season) s
  join rank_prize_entries e
    on e.profile_id = s.profile_id and e.season = date_trunc('month', p_season::timestamp)::date
  order by 3;
$$ language sql security definer stable set search_path = public;

-- Postgres e Supabase liberam EXECUTE para todos por padrão: fecha tudo e abre só o necessário.
revoke all on function
  rank_join(smallint, text), rank_leave(), rank_health_consent(boolean), rank_sync(jsonb),
  rank_minutes(tstzmultirange), rank_scores(date), rank_region_scores(date), rank_region_board(date), rank_leaderboard(date, smallint, boolean),
  rank_close_season(date), rank_prize_standings(date)
from public, anon, authenticated;

grant execute on function
  rank_join(smallint, text), rank_leave(), rank_health_consent(boolean), rank_sync(jsonb),
  rank_region_board(date), rank_leaderboard(date, smallint, boolean)
to authenticated;

grant execute on function rank_close_season(date), rank_prize_standings(date) to service_role;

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
-- Convite por link ou busca pelo apelido do rank, com aceite dos dois lados.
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

-- ---------- DUELO DA SEMANA ----------
-- Toda semana (seg-dom, Brasília) as 35 regiões entram em algum duelo:
--   * região com 5 ou mais inscritos enfrenta outra, por sorteio (duelo 1, 2, 3...);
--   * as demais, e a que sobrar no sorteio, formam dois times (duelo 0). Assim dá
--     para jogar desde o começo, com pouca gente em cada região.
-- Nota do lado: pontos da semana divididos pelos inscritos, com o mesmo ajuste da
-- nota mensal para lado pequeno não levar vantagem. Quem treina sempre ajuda.
-- O placar só abre com 5 pessoas pontuando em cada lado (privacidade).
create table rank_duels (
  week date not null, -- segunda-feira
  duel smallint not null,
  score_1 numeric,
  score_2 numeric,
  winner smallint check (winner between 0 and 2), -- 0 = empate; nulo = sem placar
  closed_at timestamptz,
  primary key (week, duel)
);

create table rank_duel_regions (
  week date not null,
  region_id smallint not null references rank_regions(id),
  duel smallint not null,
  side smallint not null check (side in (1, 2)),
  primary key (week, region_id),
  foreign key (week, duel) references rank_duels(week, duel) on delete cascade
);

-- Pontos de cada pessoa na semana: os 5 melhores dias, como no rank do mês.
create or replace function rank_week_scores(p_week date)
returns table (profile_id uuid, region_id smallint, points integer) as $$
  with daily as (
    select a.profile_id, a.region_id, (a.started_at at time zone 'America/Sao_Paulo')::date as day,
      rank_minutes(range_agg(tstzrange(a.started_at, a.ended_at))) as total
    from rank_activities a
    where a.started_at >= p_week::timestamp at time zone 'America/Sao_Paulo'
      and a.started_at < (p_week + 7)::timestamp at time zone 'America/Sao_Paulo'
    group by 1, 2, 3
  ), scored as (
    select d.*, row_number() over (partition by d.profile_id order by d.total desc, d.day) as pos
    from daily d where d.total >= 20
  )
  select s.profile_id, s.region_id, sum(40 + least(s.total, 60))::integer
  from scored s where s.pos <= 5
  group by s.profile_id, s.region_id;
$$ language sql security definer stable set search_path = public;

create or replace function rank_duel_scores(p_week date)
returns table (duel smallint, side smallint, scorers integer, score numeric) as $$
  with people as (
    select p.profile_id, p.region_id, 0 as points from rank_participants p
    where p.consent_at < p_week::timestamp at time zone 'America/Sao_Paulo'
    union all
    select s.profile_id, s.region_id, s.points from rank_week_scores(p_week) s
  ), sides as (
    select r.duel, r.side,
      count(distinct x.profile_id)::numeric as n,
      (count(distinct x.profile_id) filter (where x.points > 0))::integer as scorers,
      coalesce(sum(x.points), 0)::numeric as pts
    from rank_duel_regions r
    left join people x on x.region_id = r.region_id
    where r.week = p_week
    group by r.duel, r.side
  ), averaged as (
    select s.*, coalesce(sum(s.pts) over (partition by s.duel) / nullif(sum(s.n) over (partition by s.duel), 0), 0) as mean
    from sides s
  )
  select a.duel, a.side, a.scorers, round((a.pts + 10 * a.mean) / (a.n + 10), 1) from averaged a;
$$ language sql security definer stable set search_path = public;

-- Sorteia a semana atual na primeira consulta e fecha as que já passaram. O
-- resultado fecha na quarta-feira, para entrar o treino de quem abriu o app depois.
create or replace function rank_duel_prepare()
returns void as $$
declare
  v_today date := (now() at time zone 'America/Sao_Paulo')::date;
  v_week date := date_trunc('week', v_today::timestamp)::date;
  v_open date;
begin
  if exists (select 1 from rank_duels where week = v_week)
    and not exists (select 1 from rank_duels where closed_at is null and week + 9 <= v_today) then
    return;
  end if;
  perform pg_advisory_xact_lock(hashtext('rank_duel_prepare'));

  if not exists (select 1 from rank_duels where week = v_week) then
    create temp table _duel on commit drop as
    with sized as (
      select r.id, (select count(*) from rank_participants p where p.region_id = r.id) as n from rank_regions r
    ), drawn as (
      select s.id, row_number() over (order by random()) as pos, count(*) over () as total from sized s where s.n >= 5
    ), paired as (
      select d.id, ((d.pos + 1) / 2)::smallint as duel, (2 - d.pos % 2)::smallint as side
      from drawn d where d.pos <= d.total - d.total % 2
    ), rest as (
      select s.id, row_number() over (order by s.n desc, random()) as pos from sized s
      where s.id not in (select id from paired)
    )
    select id, duel, side from paired
    union all
    -- 1, 2, 2, 1, 1, 2, 2, 1...: equilibra quantos inscritos cada time tem
    select id, 0::smallint, (case when pos % 4 in (0, 1) then 1 else 2 end)::smallint from rest;

    insert into rank_duels (week, duel) select distinct v_week, duel from _duel;
    insert into rank_duel_regions (week, region_id, duel, side) select v_week, id, duel, side from _duel;
    drop table _duel;
  end if;

  for v_open in select distinct week from rank_duels where closed_at is null and week + 9 <= v_today loop
    update rank_duels d
    set closed_at = now(),
      score_1 = case when s.open then s.score_1 end,
      score_2 = case when s.open then s.score_2 end,
      winner = case when s.open then case when s.score_1 > s.score_2 then 1 when s.score_2 > s.score_1 then 2 else 0 end end
    from (
      select x.duel, min(x.scorers) >= 5 and count(*) = 2 as open,
        max(x.score) filter (where x.side = 1) as score_1, max(x.score) filter (where x.side = 2) as score_2
      from rank_duel_scores(v_open) x group by x.duel
    ) s
    where d.week = v_open and d.duel = s.duel and d.closed_at is null;
  end loop;
end;
$$ language plpgsql security definer set search_path = public, pg_temp;

-- Duelos desta semana, ou da passada (p_last). side_1 e side_2 são ids de região.
create or replace function rank_duel_board(p_last boolean default false)
returns table (
  duel smallint, side_1 smallint[], side_2 smallint[], score_1 numeric, score_2 numeric,
  winner smallint, closed boolean, my_side smallint
) as $$
declare
  v_week date := date_trunc('week', now() at time zone 'America/Sao_Paulo')::date - case when p_last then 7 else 0 end;
begin
  if auth.uid() is null then return; end if;
  perform rank_duel_prepare();

  return query
  with sides as (
    select r.duel as d, r.side as s, array_agg(r.region_id order by r.region_id) as ids,
      bool_or(r.region_id = (select p.region_id from rank_participants p where p.profile_id = auth.uid())) as mine
    from rank_duel_regions r where r.week = v_week group by r.duel, r.side
  ), live as (
    select x.duel as d, x.side as s,
      case when min(x.scorers) over (partition by x.duel) >= 5 then x.score end as score
    from rank_duel_scores(v_week) x
  )
  select k.duel, a.ids, b.ids,
    case when k.closed_at is null then la.score else k.score_1 end,
    case when k.closed_at is null then lb.score else k.score_2 end,
    k.winner, k.closed_at is not null,
    case when a.mine then 1 when b.mine then 2 end::smallint
  from rank_duels k
  join sides a on a.d = k.duel and a.s = 1
  join sides b on b.d = k.duel and b.s = 2
  left join live la on la.d = k.duel and la.s = 1
  left join live lb on lb.d = k.duel and lb.s = 2
  where k.week = v_week
  order by k.duel;
end;
$$ language plpgsql security definer set search_path = public;

-- Meus pontos na semana e o retrospecto da minha região nos duelos já fechados.
create or replace function rank_duel_me()
returns table (points integer, wins integer, duels integer) as $$
  select
    coalesce((
      select sum(s.points) from rank_week_scores(date_trunc('week', now() at time zone 'America/Sao_Paulo')::date) s
      where s.profile_id = p.profile_id
    ), 0)::integer,
    (select count(*) from rank_duel_regions r join rank_duels d using (week, duel)
      where r.region_id = p.region_id and d.winner = r.side)::integer,
    (select count(*) from rank_duel_regions r join rank_duels d using (week, duel)
      where r.region_id = p.region_id and d.winner is not null)::integer
  from rank_participants p where p.profile_id = auth.uid();
$$ language sql security definer stable set search_path = public;

-- ---------- AVISO: UM AMIGO PASSOU VOCÊ ----------
alter table rank_participants
  add column friend_alerts boolean not null default true,
  add column alert_pushed_at timestamptz; -- último aviso no celular: no máximo um por dia

-- Quem estava na frente na última conta. Sem isso não há como saber que alguém passou.
alter table rank_friendships
  add column leader_id uuid,
  add column leader_season date;

-- No máximo um aviso por amigo; some quando a amizade acaba ou a pessoa retoma a frente.
create table rank_friend_alerts (
  friendship_id uuid not null references rank_friendships(id) on delete cascade,
  recipient_id uuid not null references rank_participants(profile_id) on delete cascade,
  created_at timestamptz not null default now(),
  seen_at timestamptz,
  pushed_at timestamptz,
  primary key (friendship_id, recipient_id)
);
create index idx_rank_friend_alerts_recipient on rank_friend_alerts(recipient_id);

-- Refaz a comparação de uma pessoa com cada amigo, depois que ela pontua ou aceita alguém.
create or replace function rank_refresh_friends(p_profile uuid)
returns void as $$
declare
  v_season date := date_trunc('month', now() at time zone 'America/Sao_Paulo')::date;
  v_leader uuid;
  r record;
begin
  for r in
    select f.id, f.leader_id, f.leader_season, o.profile_id as other, o.friend_alerts,
      coalesce(mine.points, 0) as my_points, coalesce(theirs.points, 0) as their_points
    from rank_friendships f
    join rank_participants o
      on o.profile_id = case when f.requester_id = p_profile then f.addressee_id else f.requester_id end
    left join rank_scores(v_season) mine on mine.profile_id = p_profile
    left join rank_scores(v_season) theirs on theirs.profile_id = o.profile_id
    where p_profile in (f.requester_id, f.addressee_id) and f.accepted_at is not null
    order by f.id
    for update of f
  loop
    -- Empate não muda quem estava na frente.
    v_leader := case
      when r.my_points > r.their_points then p_profile
      when r.their_points > r.my_points then r.other
      when r.leader_season = v_season then r.leader_id end;

    if v_leader = p_profile then
      delete from rank_friend_alerts where friendship_id = r.id and recipient_id = p_profile;
      if r.leader_season = v_season and r.leader_id = r.other and r.friend_alerts then
        insert into rank_friend_alerts (friendship_id, recipient_id) values (r.id, r.other)
        on conflict (friendship_id, recipient_id) do update set created_at = now(), seen_at = null, pushed_at = null;
      end if;
    end if;

    update rank_friendships set leader_id = v_leader, leader_season = v_season
    where id = r.id and (leader_id is distinct from v_leader or leader_season is distinct from v_season);
  end loop;
end;
$$ language plpgsql security definer set search_path = public;

-- Aceitar também marca quem está na frente, para o primeiro aviso já sair certo.
create or replace function rank_friendship_accepted()
returns trigger as $$
begin
  perform rank_refresh_friends(new.requester_id);
  return null;
end;
$$ language plpgsql security definer set search_path = public;

create trigger trg_rank_friendship_accepted
  after update of accepted_at on rank_friendships
  for each row when (old.accepted_at is null and new.accepted_at is not null)
  execute function rank_friendship_accepted();

-- Atividade nova no rank refaz a comparação uma vez por envio.
create or replace function rank_activities_added()
returns trigger as $$
declare
  v_profile uuid;
begin
  for v_profile in select distinct profile_id from added loop
    perform rank_refresh_friends(v_profile);
  end loop;
  return null;
end;
$$ language plpgsql security definer set search_path = public;

create trigger trg_rank_activities_added
  after insert on rank_activities
  referencing new table as added
  for each statement execute function rank_activities_added();

-- Avisos que ainda não vi, de amigos que continuam na minha frente neste mês.
create or replace function rank_alerts()
returns table (display_name text, gap integer) as $$
  with season as (
    select date_trunc('month', now() at time zone 'America/Sao_Paulo')::date as d
  ), scores as (
    select s.profile_id, s.points from season, rank_scores(season.d) s
  )
  select p.display_name, (theirs.points - coalesce(mine.points, 0) + 1)::integer
  from rank_friend_alerts a
  join rank_friendships f on f.id = a.friendship_id and f.accepted_at is not null
  join rank_participants p
    on p.profile_id = case when f.requester_id = auth.uid() then f.addressee_id else f.requester_id end
  join scores theirs on theirs.profile_id = p.profile_id
  left join scores mine on mine.profile_id = auth.uid()
  where a.recipient_id = auth.uid() and a.seen_at is null
    and a.created_at >= (select d from season)::timestamp at time zone 'America/Sao_Paulo'
    and theirs.points > coalesce(mine.points, 0)
  order by 2, 1;
$$ language sql security definer stable set search_path = public;

create or replace function rank_alerts_seen()
returns void as $$
  update rank_friend_alerts set seen_at = now() where recipient_id = auth.uid() and seen_at is null;
$$ language sql security definer set search_path = public;

create or replace function rank_set_friend_alerts(p_on boolean)
returns void as $$
  update rank_participants set friend_alerts = p_on where profile_id = auth.uid();
  delete from rank_friend_alerts where recipient_id = auth.uid() and not p_on;
$$ language sql security definer set search_path = public;

-- Quem deve receber agora, no celular, o aviso de que p_actor passou. Reserva o
-- envio: no máximo um por dia para cada pessoa, e só entre 8h e 21h de Brasília.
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
  select due.profile_id, (select n.display_name from rank_participants n where n.profile_id = p_actor) from due;
end;
$$ language plpgsql security definer set search_path = public;

-- ---------- PERMISSÕES ----------
-- Tabelas sem policy e sem grant: o app só chega nelas pelas funções.
alter table rank_duels enable row level security;
alter table rank_duel_regions enable row level security;
alter table rank_friend_alerts enable row level security;
revoke all on rank_duels, rank_duel_regions, rank_friend_alerts from anon, authenticated;

revoke all on function
  rank_week_scores(date), rank_duel_scores(date), rank_duel_prepare(), rank_duel_board(boolean), rank_duel_me(),
  rank_refresh_friends(uuid), rank_friendship_accepted(), rank_activities_added(), rank_alerts(), rank_alerts_seen(),
  rank_set_friend_alerts(boolean), rank_claim_alert_pushes(uuid)
from public, anon, authenticated;

grant execute on function
  rank_duel_board(boolean), rank_duel_me(), rank_alerts(), rank_alerts_seen(), rank_set_friend_alerts(boolean)
to authenticated;

grant execute on function rank_claim_alert_pushes(uuid) to service_role;

-- ---------- REGISTRO MANUAL (SÓ DURANTE OS TESTES) ----------
-- Treino digitado pela própria pessoa. Fica em tabela separada do que os
-- sensores mediram, conta pontos com o mesmo teto diário e aparece marcado no
-- rank. Nunca vale medalha nem prêmio.
-- Para desligar: update rank_settings set manual_open = false;
-- O botão some e os pontos digitados saem de todos os ranks na hora.
create table rank_settings (
  id boolean primary key default true check (id),
  manual_open boolean not null default false
);
insert into rank_settings (manual_open) values (true);

create table rank_manual_activities (
  id uuid primary key default uuid_generate_v4(),
  profile_id uuid not null references rank_participants(profile_id) on delete cascade,
  region_id smallint not null references rank_regions(id), -- região no momento do registro
  kind text not null check (kind in ('musculacao', 'aerobico')),
  day date not null,
  minutes smallint not null check (minutes between 5 and 180),
  created_at timestamptz not null default now()
);

create index idx_rank_manual_activities_day on rank_manual_activities(day, profile_id);

alter table rank_settings enable row level security;
alter table rank_manual_activities enable row level security;
revoke all on rank_settings, rank_manual_activities from anon, authenticated;
create policy "rank_manual_activities_select_own" on rank_manual_activities for select using (profile_id = auth.uid());
grant select on rank_manual_activities to authenticated;

create trigger trg_rank_manual_activities_added
  after insert on rank_manual_activities
  referencing new table as added
  for each statement execute function rank_activities_added();

create or replace function rank_manual_open()
returns boolean as $$
  select coalesce((select manual_open from rank_settings), false);
$$ language sql security definer stable set search_path = public;

create or replace function rank_manual_add(p_kind text, p_day date, p_minutes integer)
returns void as $$
declare
  v_me rank_participants;
  v_today date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  if not rank_manual_open() then
    raise exception 'MANUAL_CLOSED: o registro manual está desligado';
  end if;
  select * into v_me from rank_participants where profile_id = auth.uid() for update;
  if v_me.profile_id is null then
    raise exception 'NOT_JOINED: entre no rank primeiro';
  end if;
  if p_day is null or p_day > v_today or p_day < v_today - 6 or exists (
    select 1 from rank_closed_seasons where season = date_trunc('month', p_day::timestamp)::date
  ) then
    raise exception 'INVALID_DAY: escolha um dos últimos 7 dias';
  end if;
  if (select count(*) from rank_manual_activities where profile_id = v_me.profile_id and day = p_day) >= 5 then
    raise exception 'DAY_LIMIT: até 5 registros por dia';
  end if;
  insert into rank_manual_activities (profile_id, region_id, kind, day, minutes)
  values (v_me.profile_id, v_me.region_id, p_kind, p_day, p_minutes);
end;
$$ language plpgsql security definer set search_path = public;

create or replace function rank_manual_remove(p_id uuid)
returns void as $$
begin
  delete from rank_manual_activities where id = p_id and profile_id = auth.uid();
  if found then perform rank_refresh_friends(auth.uid()); end if;
end;
$$ language plpgsql security definer set search_path = public;

-- Minutos por pessoa e dia: o que foi medido e, se pedido e ligado, o digitado.
create or replace function rank_daily(p_from date, p_to date, p_manual boolean)
returns table (
  profile_id uuid, region_id smallint, day date, total integer, aerobic integer, strength integer, manual boolean
) as $$
  -- range_agg une horários sobrepostos: relógio e celular registrando a mesma
  -- corrida contam uma vez só.
  with parts as (
    select a.profile_id, a.region_id, (a.started_at at time zone 'America/Sao_Paulo')::date as day,
      rank_minutes(range_agg(tstzrange(a.started_at, a.ended_at))) as total,
      rank_minutes(range_agg(tstzrange(a.started_at, a.ended_at)) filter (where a.kind = 'aerobico')) as aerobic,
      rank_minutes(range_agg(tstzrange(a.started_at, a.ended_at)) filter (where a.kind = 'musculacao')) as strength,
      false as manual
    from rank_activities a
    where a.started_at >= p_from::timestamp at time zone 'America/Sao_Paulo'
      and a.started_at < p_to::timestamp at time zone 'America/Sao_Paulo'
    group by 1, 2, 3
    union all
    select m.profile_id, m.region_id, m.day, m.minutes,
      case when m.kind = 'aerobico' then m.minutes else 0 end,
      case when m.kind = 'musculacao' then m.minutes else 0 end, true
    from rank_manual_activities m
    where p_manual and rank_manual_open() and m.day >= p_from and m.day < p_to
  )
  select p.profile_id, p.region_id, p.day, sum(p.total)::integer, sum(p.aerobic)::integer, sum(p.strength)::integer, bool_or(p.manual)
  from parts p group by 1, 2, 3;
$$ language sql security definer stable set search_path = public;

-- Placar do mês. p_manual = false deixa só o que foi medido (medalhas e prêmio).
create or replace function rank_scores_of(p_season date, p_manual boolean)
returns table (
  profile_id uuid, region_id smallint, points integer, active_days integer,
  minutes integer, aerobic_minutes integer, strength_minutes integer, manual boolean
) as $$
  with scored as (
    select d.*, 40 + least(d.total, 60) as day_points,
      row_number() over (partition by d.profile_id, date_trunc('week', d.day::timestamp) order by d.total desc, d.day) as week_pos
    from rank_daily(
      date_trunc('month', p_season::timestamp)::date,
      (date_trunc('month', p_season::timestamp) + interval '1 month')::date, p_manual
    ) d
    where d.total >= 20
  )
  select
    profile_id, region_id,
    coalesce(sum(day_points) filter (where week_pos <= 5), 0)::integer,
    count(*)::integer,
    sum(least(total, 60))::integer,
    sum(least(aerobic, 60))::integer,
    sum(least(strength, 60))::integer,
    bool_or(manual)
  from scored
  group by profile_id, region_id;
$$ language sql security definer stable set search_path = public;

create or replace function rank_scores(p_season date)
returns table (
  profile_id uuid, region_id smallint, points integer, active_days integer,
  minutes integer, aerobic_minutes integer, strength_minutes integer
) as $$
  select profile_id, region_id, points, active_days, minutes, aerobic_minutes, strength_minutes
  from rank_scores_of(p_season, true);
$$ language sql security definer stable set search_path = public;

-- Mesma nota da 016, com a escolha de contar ou não o que foi digitado.
create or replace function rank_region_scores_of(p_season date, p_manual boolean)
returns table (region_id smallint, participants integer, score numeric, place integer) as $$
  with totals as (
    select s.region_id, count(*)::integer as n, sum(s.points)::numeric as pts
    from rank_scores_of(p_season, p_manual) s group by s.region_id
  ), df as (
    select sum(pts) / sum(n) as avg_points from totals
  )
  select t.region_id, t.n, round((t.pts + 10 * df.avg_points) / (t.n + 10), 1),
    (rank() over (order by round((t.pts + 10 * df.avg_points) / (t.n + 10), 1) desc))::integer
  from totals t cross join df
  where t.n >= 5;
$$ language sql security definer stable set search_path = public;

create or replace function rank_region_scores(p_season date)
returns table (region_id smallint, participants integer, score numeric, place integer) as $$
  select region_id, participants, score, place from rank_region_scores_of(p_season, true);
$$ language sql security definer stable set search_path = public;

create or replace function rank_week_scores(p_week date)
returns table (profile_id uuid, region_id smallint, points integer) as $$
  with scored as (
    select d.*, row_number() over (partition by d.profile_id order by d.total desc, d.day) as pos
    from rank_daily(p_week, p_week + 7, true) d where d.total >= 20
  )
  select s.profile_id, s.region_id, sum(40 + least(s.total, 60))::integer
  from scored s where s.pos <= 5
  group by s.profile_id, s.region_id;
$$ language sql security definer stable set search_path = public;

-- ---------- DENÚNCIA DE FOTO (ver migration 036) ----------
-- Uma denúncia por pessoa e por foto. Foto nova começa sem denúncias.
create table photo_reports (
  photo_name text not null,
  reporter_id uuid not null references profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (photo_name, reporter_id)
);
create index idx_photo_reports_reporter on photo_reports(reporter_id, created_at);

-- Fotos que a dona do app olhou e manteve: não voltam a ser denunciadas.
create table photo_reviews (
  photo_name text primary key,
  kept_at timestamptz not null default now()
);

-- Sem policy e sem grant: o app só chega aqui pelas funções abaixo.
alter table photo_reports enable row level security;
alter table photo_reviews enable row level security;
revoke all on photo_reports, photo_reviews from anon, authenticated;

-- Com 3 denúncias a foto some do rank até a dona do app olhar.
create or replace function photo_hidden(p_photo text)
returns boolean as $$
  select (select count(*) from photo_reports where photo_name = p_photo) >= 3
    and not exists (select 1 from photo_reviews where photo_name = p_photo);
$$ language sql security definer stable set search_path = public;

-- O nome do arquivo só sai daqui se a pessoa quis mostrar e a foto não está escondida.
create or replace function rank_photo(p_show boolean, p_photo text)
returns text as $$
  select case when p_show and p_photo is not null and not photo_hidden(p_photo) then p_photo end;
$$ language sql security definer stable set search_path = public;

-- Listas com a coluna "manual". As funções antigas viram atalhos para elas,
-- para a versão anterior do site continuar funcionando.
create or replace function rank_board_rows(
  p_season date, p_region_id smallint default null, p_prize_only boolean default false,
  p_offset integer default 0, p_limit integer default 50
)
returns table (
  n integer, total integer, display_name text, points integer, active_days integer,
  minutes integer, place integer, is_me boolean, in_prize boolean, manual boolean, profile_code uuid, photo text
) as $$
  with entries as (
    select s.*, e.profile_id is not null as in_prize
    from rank_scores_of(p_season, not p_prize_only) s
    left join rank_prize_entries e
      on e.profile_id = s.profile_id and e.season = date_trunc('month', p_season::timestamp)::date
    where p_region_id is null or s.region_id = p_region_id
  ), board as (
    select x.*, p.display_name, p.profile_code, rank_photo(p.show_photo, a.photo_name) as photo,
      (rank() over (order by x.points desc, x.active_days desc, x.minutes desc))::integer as pos,
      (row_number() over (order by x.points desc, x.active_days desc, x.minutes desc, p.display_name, x.profile_id))::integer as line,
      (count(*) over ())::integer as lines,
      -- Região com menos de 5 participantes não é divulgada: cada um só vê a si.
      p_region_id is null or (select count(*) from entries) >= 5 as open
    from entries x
    join rank_participants p on p.profile_id = x.profile_id
    join profiles a on a.id = x.profile_id
    where not p_prize_only or x.in_prize
  ), me as (
    select b.line, (select max(a.line) from board a where a.points > b.points) as rival
    from board b where b.profile_id = auth.uid()
  )
  select case when b.open then b.line else 1 end, case when b.open then b.lines else 1 end,
    b.display_name, b.points, b.active_days, b.minutes, b.pos, b.profile_id = auth.uid(), b.in_prize, b.manual, b.profile_code, b.photo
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

create or replace function rank_board(
  p_season date, p_region_id smallint default null, p_prize_only boolean default false,
  p_offset integer default 0, p_limit integer default 50
)
returns table (
  n integer, total integer, display_name text, points integer, active_days integer,
  minutes integer, place integer, is_me boolean, in_prize boolean
) as $$
  select n, total, display_name, points, active_days, minutes, place, is_me, in_prize
  from rank_board_rows(p_season, p_region_id, p_prize_only, p_offset, p_limit);
$$ language sql security definer stable set search_path = public;

create or replace function rank_friends_rows(p_season date)
returns table (
  n integer, total integer, display_name text, points integer, active_days integer,
  minutes integer, place integer, is_me boolean, in_prize boolean, manual boolean, profile_code uuid, photo text
) as $$
  with people as (
    select auth.uid() as id
    union
    select case when f.requester_id = auth.uid() then f.addressee_id else f.requester_id end
    from rank_friendships f
    where auth.uid() in (f.requester_id, f.addressee_id) and f.accepted_at is not null
  ), entries as (
    select p.profile_id, p.profile_code, p.display_name, coalesce(s.points, 0) as points,
      coalesce(s.active_days, 0) as active_days, coalesce(s.minutes, 0) as minutes, e.profile_id is not null as in_prize,
      coalesce(s.manual, false) as manual, rank_photo(p.show_photo, a.photo_name) as photo
    from people
    join rank_participants p on p.profile_id = people.id
    join profiles a on a.id = p.profile_id
    left join rank_scores_of(p_season, true) s on s.profile_id = p.profile_id
    left join rank_prize_entries e
      on e.profile_id = p.profile_id and e.season = date_trunc('month', p_season::timestamp)::date
  )
  select
    (row_number() over (order by x.points desc, x.active_days desc, x.minutes desc, x.display_name, x.profile_id))::integer,
    (count(*) over ())::integer, x.display_name, x.points, x.active_days, x.minutes,
    (rank() over (order by x.points desc, x.active_days desc, x.minutes desc))::integer,
    x.profile_id = auth.uid(), x.in_prize, x.manual, x.profile_code, x.photo
  from entries x
  order by 1;
$$ language sql security definer stable set search_path = public;

create or replace function rank_friends_board(p_season date)
returns table (
  n integer, total integer, display_name text, points integer, active_days integer,
  minutes integer, place integer, is_me boolean, in_prize boolean
) as $$
  select n, total, display_name, points, active_days, minutes, place, is_me, in_prize
  from rank_friends_rows(p_season);
$$ language sql security definer stable set search_path = public;

-- Medalhas e prêmio: só o que foi medido.
create or replace function rank_close_season(p_season date)
returns integer as $$
declare
  v_season date := date_trunc('month', p_season::timestamp)::date;
  v_count integer;
begin
  if v_season >= date_trunc('month', now() at time zone 'America/Sao_Paulo')::date then
    raise exception 'SEASON_OPEN: o mês ainda não terminou';
  end if;

  insert into rank_closed_seasons (season) values (v_season) on conflict do nothing;
  if not found then return 0; end if;

  insert into rank_medals (profile_id, season, kind, place, region_id)
  with s as (
    select *, count(*) over (partition by region_id) as region_total from rank_scores_of(v_season, false)
  ), ranked as (
    select profile_id, region_id, 'geral' as kind,
      rank() over (order by points desc, active_days desc, minutes desc) as place from s
    union all
    select profile_id, region_id, 'regiao',
      rank() over (partition by region_id order by points desc, active_days desc, minutes desc) from s where region_total >= 5
    union all
    select profile_id, region_id, 'aerobico', rank() over (order by aerobic_minutes desc) from s where aerobic_minutes > 0
    union all
    select profile_id, region_id, 'musculacao', rank() over (order by strength_minutes desc) from s where strength_minutes > 0
    union all
    select profile_id, region_id, 'constancia', 1 from s where active_days >= 12
    union all
    select s.profile_id, s.region_id, 'regiao_campea', 1
      from s join rank_region_scores_of(v_season, false) r on r.region_id = s.region_id and r.place = 1
  )
  select profile_id, v_season, kind, place::smallint, region_id from ranked where place <= 3;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$ language plpgsql security definer set search_path = public;

create or replace function rank_prize_standings(p_season date)
returns table (profile_id uuid, points integer, place integer) as $$
  select s.profile_id, s.points,
    (rank() over (order by s.points desc, s.active_days desc, s.minutes desc))::integer
  from rank_scores_of(p_season, false) s
  join rank_prize_entries e
    on e.profile_id = s.profile_id and e.season = date_trunc('month', p_season::timestamp)::date
  order by 3;
$$ language sql security definer stable set search_path = public;

-- Trocar de região também fica travado depois de um registro manual no mês.
create or replace function rank_join(p_region_id smallint, p_display_name text)
returns void as $$
declare
  v_name text := regexp_replace(btrim(p_display_name), '\s+', ' ', 'g');
  v_current smallint;
begin
  if not exists (select 1 from profiles where id = auth.uid() and role = 'aluno') then
    raise exception 'NOT_AUTHORIZED: o rank é para alunos';
  end if;

  select region_id into v_current from rank_participants where profile_id = auth.uid() for update;

  -- Trocar de região no meio do mês deixaria a pessoa escolher onde é mais fácil ganhar.
  if v_current is distinct from p_region_id and (exists (
    select 1 from rank_activities
    where profile_id = auth.uid()
      and started_at >= date_trunc('month', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo'
  ) or exists (
    select 1 from rank_manual_activities
    where profile_id = auth.uid()
      and day >= date_trunc('month', now() at time zone 'America/Sao_Paulo')::date
  )) then
    raise exception 'REGION_LOCKED: você já treinou neste mês; a região pode ser trocada no mês que vem';
  end if;

  insert into rank_participants (profile_id, region_id, display_name)
  values (auth.uid(), p_region_id, v_name)
  on conflict (profile_id) do update
    set region_id = excluded.region_id, display_name = excluded.display_name;
end;
$$ language plpgsql security definer set search_path = public;

revoke all on function
  rank_manual_open(), rank_manual_add(text, date, integer), rank_manual_remove(uuid), rank_daily(date, date, boolean),
  rank_scores_of(date, boolean), rank_region_scores_of(date, boolean),
  rank_board_rows(date, smallint, boolean, integer, integer), rank_friends_rows(date)
from public, anon, authenticated;

grant execute on function
  rank_manual_open(), rank_manual_add(text, date, integer), rank_manual_remove(uuid),
  rank_board_rows(date, smallint, boolean, integer, integer), rank_friends_rows(date)
to authenticated;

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

-- =========================================================
-- TEMPLATE PADRÃO PAR-Q (seed)
-- =========================================================
insert into anamnese_templates (personal_id, name, questions, is_default) values (
  null,
  'PAR-Q (Padrão)',
  '[
    {"id": "q1", "text": "Algum médico já disse que você possui um problema cardíaco e recomendou atividade física apenas sob supervisão?"},
    {"id": "q2", "text": "Você sente dor no peito quando pratica atividade física?"},
    {"id": "q3", "text": "No último mês, você sentiu dor no peito quando não estava praticando atividade física?"},
    {"id": "q4", "text": "Você mantém o equilíbrio devido a tonturas ou perda de consciência?"},
    {"id": "q5", "text": "Você tem algum problema ósseo ou articular que poderia ser piorado pela atividade física?"},
    {"id": "q6", "text": "Você toma atualmente algum medicamento para pressão arterial ou problema cardíaco?"},
    {"id": "q7", "text": "Você conhece alguma outra razão pela qual não deveria praticar atividade física?"}
  ]'::jsonb,
  true
);

-- ---------- GRUPOS COM META DA SEMANA (ver migration 023) ----------
-- Como funciona:
--   * a entrada exige aceitar um convite interno ou por link. Não há busca de grupos.
--   * só quem está no grupo vê a lista de pessoas, os pontos e a meta;
--   * a meta é "cada um treina N dias na semana" (seg-dom, Brasília). O grupo soma
--     os dias de todos, até 5 por pessoa: quem treina a mais cobre quem faltou.
--     Dia que vale é o mesmo do rank: 20 minutos ou mais.
create table rank_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 40),
  kind text not null check (kind in ('academia', 'trabalho', 'familia', 'amigos')),
  code text not null unique default left(replace(gen_random_uuid()::text, '-', ''), 12),
  goal_days smallint not null check (goal_days between 1 and 5),
  -- Trocar a meta vale a partir de goal_week (segunda-feira). A anterior fica
  -- guardada para o resultado da semana passada não mudar depois.
  goal_week date not null,
  prev_goal_days smallint check (prev_goal_days between 1 and 5),
  created_at timestamptz not null default now()
);

create table rank_group_members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references rank_groups(id) on delete cascade,
  profile_id uuid not null references rank_participants(profile_id) on delete cascade,
  is_owner boolean not null default false,
  joined_at timestamptz not null default now(),
  unique (group_id, profile_id)
);

create index idx_rank_group_members_profile on rank_group_members(profile_id);
create index idx_rank_group_members_owner on rank_group_members(group_id) where is_owner;

-- Sem policy e sem grant: o app só chega aqui pelas funções abaixo.
alter table rank_groups enable row level security;
alter table rank_group_members enable row level security;
revoke all on rank_groups, rank_group_members from anon, authenticated;

-- Quando alguém sai, é removido, deixa o rank ou exclui a conta: se era o último
-- admin, assume quem está há mais tempo; grupo vazio é apagado.
create or replace function rank_group_member_gone()
returns trigger as $$
begin
  perform 1 from rank_groups where id = old.group_id for update;
  if not found then return null; end if; -- o grupo inteiro está sendo apagado

  if not exists (select 1 from rank_group_members where group_id = old.group_id) then
    delete from rank_groups where id = old.group_id;
  elsif not exists (select 1 from rank_group_members where group_id = old.group_id and is_owner) then
    update rank_group_members set is_owner = true
    where id = (select id from rank_group_members where group_id = old.group_id order by joined_at, id limit 1);
  end if;
  return null;
end;
$$ language plpgsql security definer set search_path = public;

create trigger trg_rank_group_member_gone
  after delete on rank_group_members
  for each row execute function rank_group_member_gone();

-- ---------- INTERNAS ----------
create or replace function rank_this_week()
returns date as $$
  select date_trunc('week', now() at time zone 'America/Sao_Paulo')::date;
$$ language sql stable set search_path = public;

create or replace function rank_in_group(p_group uuid, p_owner boolean default false)
returns boolean as $$
  select exists (
    select 1 from rank_group_members
    where group_id = p_group and profile_id = auth.uid() and (is_owner or not p_owner)
  );
$$ language sql security definer stable set search_path = public;

-- A semana de cada pessoa em cada grupo pedido: dias que valeram, pontos (5
-- melhores dias) e a parte dela na meta. Quem entra no meio da semana só deve
-- os dias que ainda cabem nela.
create or replace function rank_group_week(p_groups uuid[], p_week date)
returns table (
  group_id uuid, member_id uuid, profile_id uuid, days integer, points integer,
  minutes integer, goal integer, manual boolean
) as $$
  with scored as (
    select d.profile_id, least(d.total, 60) as minutes, d.manual,
      row_number() over (partition by d.profile_id order by d.total desc, d.day) as pos
    from rank_daily(p_week, p_week + 7, true) d where d.total >= 20
  ), weekly as (
    select s.profile_id, count(*)::integer as days, sum(s.minutes)::integer as minutes,
      (sum(40 + s.minutes) filter (where s.pos <= 5))::integer as points, bool_or(s.manual) as manual
    from scored s group by s.profile_id
  )
  select m.group_id, m.id, m.profile_id, coalesce(w.days, 0), coalesce(w.points, 0), coalesce(w.minutes, 0),
    least(
      case when g.goal_week > p_week then coalesce(g.prev_goal_days, g.goal_days) else g.goal_days end,
      p_week + 7 - (m.joined_at at time zone 'America/Sao_Paulo')::date
    )::integer,
    coalesce(w.manual, false)
  from rank_group_members m
  join rank_groups g on g.id = m.group_id
  left join weekly w on w.profile_id = m.profile_id
  where m.group_id = any(p_groups)
    and (m.joined_at at time zone 'America/Sao_Paulo')::date < p_week + 7;
$$ language sql security definer stable set search_path = public;

-- ---------- CRIAR E CUIDAR ----------
create or replace function rank_group_create(p_name text, p_kind text, p_goal integer)
returns uuid as $$
declare
  v_id uuid;
begin
  -- A trava na própria linha impede passar do limite com dois envios juntos.
  perform 1 from rank_participants where profile_id = auth.uid() for update;
  if not found then
    raise exception 'NOT_PARTICIPANT: entre no rank primeiro';
  end if;
  if (select count(*) from rank_group_members where profile_id = auth.uid()) >= 10 then
    raise exception 'TOO_MANY_GROUPS: limite de 10 grupos';
  end if;

  insert into rank_groups (name, kind, goal_days, goal_week)
  values (regexp_replace(btrim(p_name), '\s+', ' ', 'g'), p_kind, p_goal, rank_this_week())
  returning id into v_id;
  insert into rank_group_members (group_id, profile_id, is_owner) values (v_id, auth.uid(), true);
  return v_id;
end;
$$ language plpgsql security definer set search_path = public;

create or replace function rank_group_update(p_group uuid, p_name text, p_kind text, p_goal integer)
returns void as $$
begin
  if not rank_in_group(p_group, true) then
    raise exception 'NOT_OWNER: só quem cuida do grupo pode mudar';
  end if;
  update rank_groups g
  set name = regexp_replace(btrim(p_name), '\s+', ' ', 'g'),
    kind = p_kind,
    prev_goal_days = case when g.goal_days <> p_goal and g.goal_week < rank_this_week() then g.goal_days else g.prev_goal_days end,
    goal_week = case when g.goal_days <> p_goal then rank_this_week() else g.goal_week end,
    goal_days = p_goal
  where g.id = p_group;
end;
$$ language plpgsql security definer set search_path = public;

create or replace function rank_group_delete(p_group uuid)
returns void as $$
begin
  if not rank_in_group(p_group, true) then
    raise exception 'NOT_OWNER: só quem cuida do grupo pode apagar';
  end if;
  delete from rank_groups where id = p_group;
end;
$$ language plpgsql security definer set search_path = public;

-- Código do convite. Todo membro pode convidar; só quem cuida do grupo troca o código.
create or replace function rank_group_code(p_group uuid, p_renew boolean default false)
returns text as $$
begin
  if not rank_in_group(p_group, p_renew) then return null; end if;
  if p_renew then
    update rank_groups set code = left(replace(gen_random_uuid()::text, '-', ''), 12) where id = p_group;
  end if;
  return (select code from rank_groups where id = p_group);
end;
$$ language plpgsql security definer set search_path = public;

-- Tirar alguém também troca o código, senão a pessoa voltaria pelo mesmo link.
create or replace function rank_group_remove(p_member uuid)
returns void as $$
declare
  v_group uuid;
begin
  select group_id into v_group from rank_group_members where id = p_member and profile_id <> auth.uid();
  if v_group is null or not rank_in_group(v_group, true) then
    raise exception 'NOT_OWNER: só quem cuida do grupo pode tirar alguém';
  end if;
  delete from rank_group_members where id = p_member;
  perform rank_group_code(v_group, true);
end;
$$ language plpgsql security definer set search_path = public;

-- ---------- CONVITE E SAÍDA ----------
-- O que o convidado vê antes de aceitar: nome, meta e quem cuida. Nunca a lista
-- de pessoas. O id só vem para quem já está no grupo.
create or replace function rank_group_preview(p_code text)
returns table (id uuid, name text, kind text, goal_days smallint, owner_name text) as $$
  select case when rank_in_group(g.id) then g.id end, g.name, g.kind, g.goal_days, p.display_name
  from rank_groups g
  join rank_group_members m on m.group_id = g.id and m.is_owner
  join rank_participants p on p.profile_id = m.profile_id
  where g.code = p_code and auth.uid() is not null
  order by m.joined_at, m.id limit 1;
$$ language sql security definer stable set search_path = public;

create or replace function public.rank_group_promote(p_group uuid, p_member uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform 1 from rank_group_members
    where group_id = p_group and profile_id = auth.uid() and is_owner for share;
  if not found then raise exception 'NOT_OWNER'; end if;

  update rank_group_members set is_owner = true
    where group_id = p_group and id = p_member and profile_id <> auth.uid() and not is_owner;
  if not found then raise exception 'INVALID_MEMBER'; end if;
end;
$$;
revoke all on function public.rank_group_promote(uuid,uuid) from public, anon;
grant execute on function public.rank_group_promote(uuid,uuid) to authenticated;

create or replace function rank_group_join(p_code text)
returns uuid as $$
declare
  v_group uuid;
begin
  perform 1 from rank_participants where profile_id = auth.uid() for update;
  if not found then
    raise exception 'NOT_PARTICIPANT: entre no rank primeiro';
  end if;
  select id into v_group from rank_groups where code = p_code for update;
  if v_group is null then
    raise exception 'INVALID_CODE: este link não vale';
  end if;
  if rank_in_group(v_group) then return v_group; end if;
  if (select count(*) from rank_group_members where profile_id = auth.uid()) >= 10 then
    raise exception 'TOO_MANY_GROUPS: limite de 10 grupos';
  end if;
  if (select count(*) from rank_group_members where group_id = v_group) >= 100 then
    raise exception 'GROUP_FULL: limite de 100 pessoas';
  end if;
  insert into rank_group_members (group_id, profile_id) values (v_group, auth.uid());
  return v_group;
end;
$$ language plpgsql security definer set search_path = public;

create or replace function rank_group_leave(p_group uuid)
returns void as $$
  delete from rank_group_members where group_id = p_group and profile_id = auth.uid();
$$ language sql security definer set search_path = public;

-- ---------- LEITURA ----------
-- Meus grupos, com o andamento da semana.
create or replace function rank_groups_mine()
returns table (
  id uuid, name text, kind text, goal_days smallint, is_owner boolean, members integer,
  my_days integer, my_goal integer, team_days integer, team_goal integer
) as $$
  with mine as (
    select m.group_id, m.is_owner from rank_group_members m where m.profile_id = auth.uid()
  )
  select g.id, g.name, g.kind, g.goal_days, mine.is_owner, count(*)::integer,
    (max(w.days) filter (where w.profile_id = auth.uid()))::integer,
    (max(w.goal) filter (where w.profile_id = auth.uid()))::integer,
    sum(least(w.days, 5))::integer, sum(w.goal)::integer
  from mine
  join rank_groups g on g.id = mine.group_id
  join rank_group_week(array(select group_id from mine), rank_this_week()) w on w.group_id = g.id
  group by g.id, mine.is_owner
  order by g.name, g.id;
$$ language sql security definer stable set search_path = public;

-- Placar do grupo: da semana ou do mês (p_month). Quem ainda não pontuou aparece com zero.
create or replace function rank_group_rows(p_group uuid, p_month boolean default false)
returns table (
  n integer, total integer, display_name text, points integer, active_days integer,
  minutes integer, place integer, is_me boolean, in_prize boolean, manual boolean, profile_code uuid, photo text
) as $$
  with entries as (
    select w.profile_id, w.points, w.days as active_days, w.minutes, w.manual
    from rank_group_week(array[p_group], rank_this_week()) w
    where not p_month
    union all
    select m.profile_id, coalesce(s.points, 0), coalesce(s.active_days, 0), coalesce(s.minutes, 0), coalesce(s.manual, false)
    from rank_group_members m
    left join rank_scores_of((now() at time zone 'America/Sao_Paulo')::date, true) s on s.profile_id = m.profile_id
    where p_month and m.group_id = p_group
  )
  select
    (row_number() over (order by x.points desc, x.active_days desc, x.minutes desc, p.display_name, x.profile_id))::integer,
    (count(*) over ())::integer, p.display_name, x.points, x.active_days, x.minutes,
    (rank() over (order by x.points desc, x.active_days desc, x.minutes desc))::integer,
    x.profile_id = auth.uid(), false, x.manual, p.profile_code, rank_photo(p.show_photo, a.photo_name)
  from entries x
  join rank_participants p on p.profile_id = x.profile_id
  join profiles a on a.id = p.profile_id
  where rank_in_group(p_group)
  order by 1;
$$ language sql security definer stable set search_path = public;

-- Quem está no grupo e como vai na meta. O id é o da participação, não o da pessoa.
create or replace function rank_group_members_list(p_group uuid)
returns table (id uuid, display_name text, is_owner boolean, is_me boolean, days integer, goal integer) as $$
  select m.id, p.display_name, m.is_owner, m.profile_id = auth.uid(), w.days, w.goal
  from rank_group_week(array[p_group], rank_this_week()) w
  join rank_group_members m on m.id = w.member_id
  join rank_participants p on p.profile_id = m.profile_id
  where rank_in_group(p_group)
  order by p.display_name, m.id;
$$ language sql security definer stable set search_path = public;

-- Como foi a semana passada, para quem já estava no grupo. Sem linha = não havia grupo.
create or replace function rank_group_last_week(p_group uuid)
returns table (team_days integer, team_goal integer, best_name text, best_points integer) as $$
  with w as (
    select x.*, p.display_name from rank_group_week(array[p_group], rank_this_week() - 7) x
    join rank_participants p on p.profile_id = x.profile_id
    where rank_in_group(p_group)
  ), best as (
    select display_name, points from w where points > 0
    order by points desc, days desc, minutes desc, display_name limit 1
  )
  select sum(least(w.days, 5))::integer, sum(w.goal)::integer,
    (select display_name from best), (select points from best)
  from w having count(*) > 0;
$$ language sql security definer stable set search_path = public;

create or replace function rank_account_friends(p_season date)
returns table (
  friendship_id uuid,
  profile_id uuid,
  display_name text,
  photo text,
  place integer,
  points integer,
  group_id uuid,
  group_name text,
  group_place integer,
  group_points integer
) as $$
  with friends as (
    select
      f.id as friendship_id,
      case when f.requester_id = auth.uid() then f.addressee_id else f.requester_id end as profile_id
    from rank_friendships f
    where auth.uid() in (f.requester_id, f.addressee_id)
      and f.accepted_at is not null
  ), people as (
    select auth.uid() as profile_id
    union
    select f.profile_id from friends f
  ), entries as (
    select
      rp.profile_id,
      rp.display_name,
      rank_photo(rp.show_photo, p.photo_name) as photo,
      coalesce(s.points, 0)::integer as points,
      coalesce(s.active_days, 0)::integer as active_days,
      coalesce(s.minutes, 0)::integer as minutes
    from people
    join rank_participants rp on rp.profile_id = people.profile_id
    join profiles p on p.id = rp.profile_id
    left join rank_scores_of(p_season, true) s on s.profile_id = rp.profile_id
  ), friend_board as (
    select
      entries.*,
      (rank() over (order by points desc, active_days desc, minutes desc))::integer as place
    from entries
  ), shared_groups as (
    select distinct f.profile_id, mine.group_id
    from friends f
    join rank_group_members mine on mine.profile_id = auth.uid()
    join rank_group_members theirs
      on theirs.group_id = mine.group_id and theirs.profile_id = f.profile_id
    join rank_groups g on g.id = mine.group_id
  ), weekly_board as (
    select
      w.group_id,
      w.profile_id,
      w.points,
      (rank() over (
        partition by w.group_id
        order by w.points desc, w.days desc, w.minutes desc
      ))::integer as place
    from rank_group_week(
      array(select distinct group_id from shared_groups),
      rank_this_week()
    ) w
  ), friend_group_rows as (
    select
      shared.profile_id,
      shared.group_id,
      g.name as group_name,
      weekly.place as group_place,
      weekly.points as group_points
    from shared_groups shared
    join weekly_board weekly
      on weekly.group_id = shared.group_id and weekly.profile_id = shared.profile_id
    join rank_groups g on g.id = shared.group_id
  )
  select
    f.friendship_id,
    f.profile_id,
    board.display_name,
    board.photo,
    board.place,
    board.points,
    group_rows.group_id,
    group_rows.group_name,
    group_rows.group_place,
    group_rows.group_points
  from friends f
  join friend_board board on board.profile_id = f.profile_id
  left join friend_group_rows group_rows on group_rows.profile_id = f.profile_id
  order by board.place, board.display_name, group_rows.group_name;
$$ language sql security definer stable set search_path = public;


-- ---------- PERMISSÕES ----------
revoke all on function
  rank_group_member_gone(), rank_this_week(), rank_in_group(uuid, boolean), rank_group_week(uuid[], date),
  rank_group_create(text, text, integer), rank_group_update(uuid, text, text, integer), rank_group_delete(uuid),
  rank_group_code(uuid, boolean), rank_group_remove(uuid), rank_group_preview(text), rank_group_join(text),
  rank_group_leave(uuid), rank_groups_mine(), rank_group_rows(uuid, boolean), rank_group_members_list(uuid),
  rank_group_last_week(uuid)
from public, anon, authenticated;

grant execute on function
  rank_group_create(text, text, integer), rank_group_update(uuid, text, text, integer), rank_group_delete(uuid),
  rank_group_code(uuid, boolean), rank_group_remove(uuid), rank_group_preview(text), rank_group_join(text),
  rank_group_leave(uuid), rank_groups_mine(), rank_group_rows(uuid, boolean), rank_group_members_list(uuid),
  rank_group_last_week(uuid)
to authenticated;

-- =========================================================
-- STORAGE BUCKETS (execute também via Dashboard > Storage se preferir)
-- =========================================================
-- file_size_limit em bytes; allowed_mime_types restringe upload no nível do
-- Storage (o Supabase rejeita antes mesmo de gravar) — proteção que não
-- depende de validação no frontend.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 5242880, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update set file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('assessment-photos', 'assessment-photos', false, 10485760, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update set file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('brand-logos', 'brand-logos', true, 2097152, array['image/png', 'image/jpeg', 'image/webp', 'image/x-icon'])
on conflict (id) do update set file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Sem policy: só o servidor grava, e ninguém lista. O nome do arquivo é sorteado e
-- não leva o id da conta; quem recebe o nome consegue abrir a foto.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('profile-photos', 'profile-photos', true, 1048576, array['image/jpeg'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Políticas de storage: aluno só sobe/lê fotos vinculadas a si mesmo;
-- personal lê fotos dos seus alunos.
create policy "assessment_photos_insert_own"
  on storage.objects for insert
  with check (
    bucket_id = 'assessment-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "assessment_photos_select_own_or_personal"
  on storage.objects for select
  using (
    bucket_id = 'assessment-photos'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or exists (
        select 1 from students s
        where s.profile_id::text = (storage.foldername(name))[1]
        and s.personal_id = auth.uid()
      )
    )
  );

create policy "avatars_public_select"
  on storage.objects for select
  using (bucket_id = 'avatars');

create policy "avatars_insert_own"
  on storage.objects for insert
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "brand_logos_public_select"
  on storage.objects for select
  using (bucket_id = 'brand-logos');

create policy "brand_logos_insert_own"
  on storage.objects for insert
  with check (bucket_id = 'brand-logos' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "brand_logos_update_own"
  on storage.objects for update
  using (bucket_id = 'brand-logos' and (storage.foldername(name))[1] = auth.uid()::text);

-- =========================================================
-- PERFIL DO RANK (ver migration 030)
-- =========================================================
create unique index idx_rank_participants_profile_code on rank_participants(profile_code);

-- O que qualquer pessoa logada vê ao tocar em alguém no rank: apelido, região,
-- mês em que criou a conta, dias que valeram ponto e medalhas. Nunca devolve id
-- da conta, nome real, e-mail, data exata, treino ou medida.
create or replace function rank_profile(p_code uuid)
returns table (display_name text, region text, member_since date, active_days integer, is_me boolean, medals jsonb, photo text) as $$
  select p.display_name, r.name,
    date_trunc('month', a.created_at at time zone 'America/Sao_Paulo')::date,
    -- Mesma conta da rank_daily, só para esta pessoa: horário sobreposto conta uma
    -- vez, e o dia vale a partir de 20 minutos.
    (select count(*) from (
      select d.day from (
        select (x.started_at at time zone 'America/Sao_Paulo')::date as day,
          rank_minutes(range_agg(tstzrange(x.started_at, x.ended_at))) as minutes
        from rank_activities x where x.profile_id = p.profile_id group by 1
        union all
        select m.day, m.minutes from rank_manual_activities m
        where m.profile_id = p.profile_id and rank_manual_open()
      ) d group by d.day having sum(d.minutes) >= 20
    ) days)::integer,
    p.profile_id = auth.uid(),
    coalesce((
      select jsonb_agg(jsonb_build_object('season', m.season, 'kind', m.kind, 'place', m.place) order by m.season desc, m.place, m.kind)
      from rank_medals m where m.profile_id = p.profile_id
    ), '[]'::jsonb),
    rank_photo(p.show_photo, a.photo_name)
  from rank_participants p
  join rank_regions r on r.id = p.region_id
  join profiles a on a.id = p.profile_id
  where p.profile_code = p_code and auth.uid() is not null;
$$ language sql security definer stable set search_path = public;

-- Mostrar ou esconder a própria foto no rank.
create or replace function rank_set_photo(p_on boolean)
returns void as $$
  update rank_participants set show_photo = coalesce(p_on, false) where profile_id = auth.uid();
$$ language sql security definer set search_path = public;

revoke all on function rank_profile(uuid), rank_set_photo(boolean) from public, anon, authenticated;
grant execute on function rank_profile(uuid), rank_set_photo(boolean) to authenticated;

-- =========================================================
-- REALTIME (ver migration 011)
-- Habilita eventos realtime no chat. Respeita a RLS de messages.
-- =========================================================
alter publication supabase_realtime add table messages;
alter table messages replica identity full;

-- =========================================================
-- NÚMEROS DE USO (ver migration 025 para detalhes/comentários)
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

-- ---------- DENÚNCIA DE FOTO: ENVIO E REVISÃO (ver migration 036) ----------
create or replace function rank_report_photo(p_code uuid)
returns void as $$
declare
  v_photo text;
begin
  if auth.uid() is null then
    raise exception 'NOT_AUTHORIZED: entre na sua conta';
  end if;
  select rank_photo(p.show_photo, a.photo_name) into v_photo
  from rank_participants p join profiles a on a.id = p.profile_id
  where p.profile_code = p_code and p.profile_id <> auth.uid();
  -- Foto que já saiu ou que já foi conferida: nada a fazer.
  if v_photo is null or exists (select 1 from photo_reviews where photo_name = v_photo) then return; end if;

  if (select count(*) from photo_reports where reporter_id = auth.uid() and created_at > now() - interval '1 day') >= 20 then
    raise exception 'TOO_MANY_REPORTS: até 20 denúncias por dia';
  end if;
  insert into photo_reports (photo_name, reporter_id) values (v_photo, auth.uid()) on conflict do nothing;
end;
$$ language plpgsql security definer set search_path = public;

-- Para a pessoa saber por que a foto dela sumiu do rank.
create or replace function photo_hidden_mine()
returns boolean as $$
  select coalesce((select photo_hidden(photo_name) from profiles where id = auth.uid() and photo_name is not null), false);
$$ language sql security definer stable set search_path = public;

-- O que falta olhar. Vazio para quem não é dona do app; nunca diz quem denunciou.
create or replace function photo_reports_pending()
returns table (photo text, display_name text, reports integer, hidden boolean) as $$
  select a.photo_name, coalesce(p.display_name, 'Saiu do rank'), count(*)::integer, photo_hidden(a.photo_name)
  from photo_reports r
  join profiles a on a.photo_name = r.photo_name
  left join rank_participants p on p.profile_id = a.id
  where is_app_owner() and not exists (select 1 from photo_reviews v where v.photo_name = r.photo_name)
  group by a.photo_name, p.display_name
  order by 3 desc, min(r.created_at);
$$ language sql security definer stable set search_path = public;

revoke all on function
  photo_hidden(text), rank_photo(boolean, text), rank_report_photo(uuid), photo_hidden_mine(), photo_reports_pending()
from public, anon, authenticated;
grant execute on function rank_report_photo(uuid), photo_hidden_mine(), photo_reports_pending() to authenticated;

-- ---------- AVISOS NO CELULAR ----------
-- No máximo um aviso por dia por pessoa, somando lembretes e avisos de amigo.
-- Os lembretes podem ser desligados em Minha conta.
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

-- =========================================================
-- DESVINCULAR ALUNO, TROCAR DE PERSONAL E AVISOS NA HORA (ver migration 028)
-- =========================================================

-- ---------- AVISO DE VÍNCULO ENCERRADO ----------
-- Mostrado uma vez, na tela inicial de quem não pediu o encerramento.
create table if not exists link_notices (
  id uuid primary key default uuid_generate_v4(),
  recipient_id uuid not null references profiles(id) on delete cascade,
  other_name text,
  created_at timestamptz not null default now()
);
create index if not exists idx_link_notices_recipient on link_notices(recipient_id);

-- Sem policy e sem grant: o app só chega na tabela pelas funções.
alter table link_notices enable row level security;
revoke all on link_notices from anon, authenticated;

create or replace function link_notices_mine()
returns table (other_name text) as $$
  select n.other_name from link_notices n where n.recipient_id = auth.uid() order by n.created_at desc;
$$ language sql security definer stable set search_path = public;

create or replace function link_notices_seen()
returns void as $$
  delete from link_notices where recipient_id = auth.uid();
$$ language sql security definer set search_path = public;

-- ---------- ENCERRAR O VÍNCULO ----------
-- Pode ser chamada pelo aluno ou pelo personal dele. A linha de students continua a
-- mesma e volta a ser da própria pessoa, como em /api/solo, então treinos, cargas,
-- sequência, medalhas, avaliações e grupos seguem com ela.
create or replace function end_personal_link(p_student_id uuid)
returns void as $$
declare
  v_student uuid;
  v_personal uuid;
  v_me uuid := auth.uid();
begin
  select s.profile_id, s.personal_id into v_student, v_personal
  from students s where s.id = p_student_id for update;

  if v_me is null or v_student is null or v_me not in (v_student, v_personal) then
    raise exception 'NOT_AUTHORIZED: este vínculo não é seu';
  end if;
  if v_student = v_personal then
    raise exception 'NOT_LINKED: este aluno já treina sem personal';
  end if;

  -- As anotações eram do personal; o próximo não deve recebê-las.
  update students set personal_id = v_student, notes = null where id = p_student_id;
  update profiles set personal_id = null where id = v_student and personal_id = v_personal;
  update workouts set personal_id = v_student where student_id = p_student_id;
  update training_plans
    set personal_id = v_student, status = case when status = 'active' then 'completed'::cycle_status else status end
    where student_id = p_student_id;

  -- Pedidos sem resposta perdem o sentido.
  delete from anamneses where student_id = p_student_id and status = 'pending';
  delete from assessments
    where student_id = p_student_id and requested and data = '{}'::jsonb and cardinality(images) = 0;

  -- Sai dos desafios em andamento; os encerrados guardam o resultado.
  delete from challenge_participants cp using challenges c
    where c.id = cp.challenge_id and cp.student_id = p_student_id and c.personal_id = v_personal
      and c.end_date >= (now() at time zone 'America/Sao_Paulo')::date;

  -- Senão o contador de não lidas ficaria preso numa conversa que não abre mais.
  update messages set read_at = now()
    where read_at is null
      and ((sender_id = v_student and receiver_id = v_personal) or (sender_id = v_personal and receiver_id = v_student));

  -- O próximo personal pede a própria autorização para dados de saúde.
  update user_consents set revoked_at = now()
    where user_id = v_student and kind = 'dados_saude' and revoked_at is null;

  insert into link_notices (recipient_id, other_name)
  select case when v_me = v_student then v_personal else v_student end, p.full_name
  from profiles p where p.id = v_me;
end;
$$ language plpgsql security definer set search_path = public;

-- ---------- TROCAR DE PERSONAL ----------
-- Encerra o vínculo atual e aceita o convite na mesma transação: se algo falhar, o
-- aluno continua com o personal de antes.
create or replace function switch_personal(p_token text)
returns void as $$
declare
  v_me uuid := auth.uid();
  v_invite invites%rowtype;
  v_student uuid;
begin
  select * into v_invite from invites where token = p_token for update;
  if v_invite.id is null or v_invite.status <> 'pending' or v_invite.expires_at < now() then
    raise exception 'INVITE_INVALID';
  end if;

  select s.id into v_student
  from students s join profiles p on p.id = s.profile_id and p.personal_id = s.personal_id
  where p.id = v_me and p.role = 'aluno' and s.personal_id <> v_invite.personal_id;
  if v_student is null then
    raise exception 'NOT_ALLOWED';
  end if;

  perform end_personal_link(v_student);
  update students set personal_id = v_invite.personal_id where id = v_student; -- confere a vaga (trigger abaixo)
  update workouts set personal_id = v_invite.personal_id where student_id = v_student;
  update training_plans set personal_id = v_invite.personal_id where student_id = v_student;
  update profiles set personal_id = v_invite.personal_id where id = v_me;
  update invites set status = 'accepted' where id = v_invite.id;
end;
$$ language plpgsql security definer set search_path = public;

-- O limite de alunos do plano só era conferido ao criar a linha, não ao trocar o personal.
create or replace trigger trg_enforce_student_plan_limit_on_change
  before update of personal_id on students
  for each row when (old.personal_id is distinct from new.personal_id and new.personal_id <> new.profile_id)
  execute function enforce_student_plan_limit();

-- ---------- QUEM NÃO É MAIS O PERSONAL ----------
-- Apagar a linha de students levava junto treinos e histórico do aluno. Agora o
-- personal encerra o vínculo pela função acima.
revoke delete on students from anon, authenticated;

-- Antes bastava conhecer o id do aluno para gravar um treino na conta dele.
alter policy "workouts_personal_full_access" on workouts
  using (personal_id = auth.uid())
  with check (personal_id = auth.uid() and is_personal_of_student(student_id));

-- Antes qualquer conta podia mandar mensagem para qualquer outra.
alter policy "messages_sender_insert" on messages
  with check (
    sender_id = auth.uid()
    and exists (
      select 1 from profiles p
      where p.id = receiver_id and (p.personal_id = auth.uid() or p.id = my_personal_id())
    )
  );

-- Quem recebe só marca como lida; antes podia reescrever o texto.
revoke update on messages from anon, authenticated;
grant update (read_at) on messages to authenticated;

-- ---------- AVISOS NA HORA ----------
-- Cada acontecimento tem uma chave e só avisa uma vez, mesmo que o app peça de novo.
create table if not exists push_sent (
  key text primary key,
  sent_at timestamptz not null default now()
);
alter table push_sent enable row level security;
revoke all on push_sent from anon, authenticated;

create or replace function push_claim_once(p_key text)
returns boolean as $$
begin
  delete from push_sent where sent_at < now() - interval '7 days';
  insert into push_sent (key) values (p_key) on conflict do nothing;
  return found;
end;
$$ language plpgsql security definer set search_path = public;

-- ---------- PERMISSÕES ----------
revoke all on function
  link_notices_mine(), link_notices_seen(), end_personal_link(uuid), switch_personal(text), push_claim_once(text)
from public, anon, authenticated;
grant execute on function link_notices_mine(), link_notices_seen(), end_personal_link(uuid), switch_personal(text) to authenticated;
grant execute on function push_claim_once(text) to service_role;

-- =========================================================
-- LINK DA TURMA E EXCLUSÃO DA CONTA DO PERSONAL (ver migration 029)
-- =========================================================

-- ---------- LINK DA TURMA ----------
-- Convite comum vale para uma pessoa; o da turma continua aberto até o personal trocar.
alter table invites add column if not exists reusable boolean not null default false;
create unique index if not exists uniq_invites_reusable on invites(personal_id) where reusable and status = 'pending';

-- ---------- ENCERRAR O VÍNCULO ----------
-- Interna: devolve a linha de students à própria pessoa. p_actor é quem pediu; o outro
-- lado recebe o aviso.
create or replace function detach_student(p_student_id uuid, p_actor uuid)
returns void as $$
declare
  v_student uuid;
  v_personal uuid;
begin
  select s.profile_id, s.personal_id into v_student, v_personal
  from students s where s.id = p_student_id for update;

  if p_actor is null or v_student is null or p_actor not in (v_student, v_personal) then
    raise exception 'NOT_AUTHORIZED: este vínculo não é seu';
  end if;
  if v_student = v_personal then
    raise exception 'NOT_LINKED: este aluno já treina sem personal';
  end if;

  -- As anotações eram do personal; o próximo não deve recebê-las.
  update students set personal_id = v_student, notes = null where id = p_student_id;
  update profiles set personal_id = null where id = v_student and personal_id = v_personal;
  update workouts set personal_id = v_student where student_id = p_student_id;
  update training_plans
    set personal_id = v_student, status = case when status = 'active' then 'completed'::cycle_status else status end
    where student_id = p_student_id;

  -- Pedidos sem resposta perdem o sentido.
  delete from anamneses where student_id = p_student_id and status = 'pending';
  delete from assessments
    where student_id = p_student_id and requested and data = '{}'::jsonb and cardinality(images) = 0;

  -- Sai dos desafios em andamento; os encerrados guardam o resultado.
  delete from challenge_participants cp using challenges c
    where c.id = cp.challenge_id and cp.student_id = p_student_id and c.personal_id = v_personal
      and c.end_date >= (now() at time zone 'America/Sao_Paulo')::date;

  -- Senão o contador de não lidas ficaria preso numa conversa que não abre mais.
  update messages set read_at = now()
    where read_at is null
      and ((sender_id = v_student and receiver_id = v_personal) or (sender_id = v_personal and receiver_id = v_student));

  -- O próximo personal pede a própria autorização para dados de saúde.
  update user_consents set revoked_at = now()
    where user_id = v_student and kind = 'dados_saude' and revoked_at is null;

  insert into link_notices (recipient_id, other_name)
  select case when p_actor = v_student then v_personal else v_student end, p.full_name
  from profiles p where p.id = p_actor;
end;
$$ language plpgsql security definer set search_path = public;

create or replace function end_personal_link(p_student_id uuid)
returns void as $$
  select detach_student(p_student_id, auth.uid());
$$ language sql security definer set search_path = public;

-- Antes de excluir a conta de um personal: sem isto, treinos e histórico de cada aluno
-- seriam apagados junto. Sem efeito para quem não tem alunos.
create or replace function release_students(p_personal uuid)
returns integer as $$
declare
  v_id uuid;
  v_count integer := 0;
begin
  for v_id in select id from students where personal_id = p_personal and profile_id <> p_personal order by id loop
    perform detach_student(v_id, p_personal);
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$ language plpgsql security definer set search_path = public;

-- Igual à da 028, mas o link da turma continua aberto.
create or replace function switch_personal(p_token text)
returns void as $$
declare
  v_me uuid := auth.uid();
  v_invite invites%rowtype;
  v_student uuid;
begin
  select * into v_invite from invites where token = p_token for update;
  if v_invite.id is null or v_invite.status <> 'pending' or v_invite.expires_at < now() then
    raise exception 'INVITE_INVALID';
  end if;

  select s.id into v_student
  from students s join profiles p on p.id = s.profile_id and p.personal_id = s.personal_id
  where p.id = v_me and p.role = 'aluno' and s.personal_id <> v_invite.personal_id;
  if v_student is null then
    raise exception 'NOT_ALLOWED';
  end if;

  perform end_personal_link(v_student);
  update students set personal_id = v_invite.personal_id where id = v_student; -- confere a vaga (trigger abaixo)
  update workouts set personal_id = v_invite.personal_id where student_id = v_student;
  update training_plans set personal_id = v_invite.personal_id where student_id = v_student;
  update profiles set personal_id = v_invite.personal_id where id = v_me;
  update invites set status = 'accepted' where id = v_invite.id and not v_invite.reusable;
end;
$$ language plpgsql security definer set search_path = public;

revoke all on function detach_student(uuid, uuid), release_students(uuid) from public, anon, authenticated;
grant execute on function release_students(uuid) to service_role;

-- 034 — Alunos novos pelo app: personais por região e pedido de contato
-- Rode no SQL Editor do Supabase ANTES de publicar o site, depois da 030. A versão
-- anterior do site continua funcionando. Pode ser aplicada mais de uma vez.
--
-- * o personal só aparece na busca se preencher o anúncio, e sai quando quiser;
-- * só quem treina sem personal vê a busca e pede contato;
-- * nome e mensagem do aluno chegam apenas ao personal escolhido;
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
-- Aplicar após a 031, antes de publicar a busca por apelido.
create or replace function public.rank_friend_search(p_query text)
returns table (profile_code uuid, display_name text, photo text, status text)
language sql stable security definer set search_path = public as $$
  select p.profile_code, p.display_name, public.rank_photo(p.show_photo, a.photo_name),
    case when f.id is null then 'nenhum'
         when f.accepted_at is not null then 'amigos'
         when f.requester_id = auth.uid() then 'enviado'
         else 'recebido' end
  from rank_participants p
  join profiles a on a.id = p.profile_id
  left join rank_friendships f
    on (f.requester_id = auth.uid() and f.addressee_id = p.profile_id)
    or (f.requester_id = p.profile_id and f.addressee_id = auth.uid())
  where exists (select 1 from rank_participants where profile_id = auth.uid())
    and p.profile_id <> auth.uid()
    and char_length(btrim(p_query)) between 2 and 24
    and strpos(lower(p.display_name), lower(btrim(p_query))) > 0
  order by lower(p.display_name) = lower(btrim(p_query)) desc,
           lower(p.display_name), p.profile_code
  limit 20;
$$;

-- Reutiliza o fluxo de convite (limite, pedido recíproco e aceite).
-- O código do link nunca sai do banco nesta operação.
create or replace function public.rank_friend_add(p_profile_code uuid)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_other uuid;
  v_code text;
begin
  if not exists (select 1 from rank_participants where profile_id = auth.uid()) then
    raise exception 'NOT_PARTICIPANT';
  end if;
  select profile_id into v_other from rank_participants
    where profile_code = p_profile_code and profile_id <> auth.uid();
  if v_other is null then raise exception 'INVALID_PROFILE'; end if;

  insert into rank_friend_codes (profile_id, code)
    values (v_other, left(replace(gen_random_uuid()::text, '-', ''), 12))
    on conflict (profile_id) do nothing;
  select code into v_code from rank_friend_codes where profile_id = v_other for share;
  return rank_friend_request(v_code);
end;
$$;

revoke all on function public.rank_friend_search(text), public.rank_friend_add(uuid) from public, anon;
grant execute on function public.rank_friend_search(text), public.rank_friend_add(uuid) to authenticated;

-- ==================================================

-- ---------------------------------------------------------
-- AGENDA DE AULAS (ver migration 035)
-- ---------------------------------------------------------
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


-- =========================================================
-- 038 — Mensalidades com Pix
-- Rode no SQL Editor do Supabase ANTES de publicar o site, depois da 037. Só cria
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

-- Convites internos. Aplicar depois das migrações de grupos e fotos (023 e 036).
create table if not exists public.rank_group_invites (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references rank_groups(id) on delete cascade,
  sender_member uuid not null references rank_group_members(id) on delete cascade,
  friendship uuid not null references rank_friendships(id) on delete cascade,
  recipient uuid not null references rank_participants(profile_id) on delete cascade,
  unique (group_id, recipient)
);
create index if not exists rank_group_invites_recipient on rank_group_invites(recipient);
alter table rank_group_invites enable row level security;
revoke all on rank_group_invites from public, anon, authenticated;

-- Entrar pelo link também consome o convite. Sair depois não o reativa.
create or replace function rank_group_clear_invite() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from rank_group_invites where group_id = new.group_id and recipient = new.profile_id;
  return new;
end;
$$;
drop trigger if exists clear_group_invite on rank_group_members;
create trigger clear_group_invite after insert on rank_group_members
  for each row execute function rank_group_clear_invite();

create or replace function rank_group_candidates(p_group uuid)
returns table(friendship uuid, display_name text, photo text, pending boolean)
language sql stable security definer set search_path = public as $$
  select f.id, p.display_name, rank_photo(p.show_photo, a.photo_name), i.id is not null
  from rank_friendships f
  join rank_participants p on p.profile_id =
    case when f.requester_id = auth.uid() then f.addressee_id else f.requester_id end
  join profiles a on a.id = p.profile_id
  left join rank_group_invites i on i.group_id = p_group and i.recipient = p.profile_id
  where rank_in_group(p_group) and f.accepted_at is not null
    and auth.uid() in (f.requester_id, f.addressee_id)
    and not exists (select 1 from rank_group_members m where m.group_id = p_group and m.profile_id = p.profile_id)
  order by p.display_name, f.id;
$$;

create or replace function rank_group_invite_friend(p_group uuid, p_friendship uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not rank_in_group(p_group) then raise exception 'NOT_MEMBER'; end if;
  perform 1 from rank_groups where id = p_group for update;
  if (select count(*) from rank_group_members where group_id = p_group) >= 100 then
    raise exception 'GROUP_FULL';
  end if;
  insert into rank_group_invites(group_id, sender_member, friendship, recipient)
  select p_group, m.id, f.id, other.id
  from rank_group_members m
  join rank_friendships f on m.profile_id in (f.requester_id, f.addressee_id)
  cross join lateral (select case when f.requester_id = m.profile_id then f.addressee_id else f.requester_id end as id) other
  where m.group_id = p_group and m.profile_id = auth.uid()
    and f.id = p_friendship and f.accepted_at is not null
    and not exists (select 1 from rank_group_members x where x.group_id = p_group and x.profile_id = other.id)
  on conflict (group_id, recipient) do nothing;
  if not found then raise exception 'INVITE_UNAVAILABLE'; end if;
end;
$$;

create or replace function rank_group_inbox()
returns table(id uuid, name text, sender text, goal_days smallint)
language sql stable security definer set search_path = public as $$
  select i.id, g.name, p.display_name, g.goal_days
  from rank_group_invites i join rank_groups g on g.id = i.group_id
  join rank_group_members m on m.id = i.sender_member
  join rank_participants p on p.profile_id = m.profile_id
  where i.recipient = auth.uid() order by g.name;
$$;

create or replace function rank_group_respond(p_invite uuid, p_accept boolean)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_code text;
begin
  -- Bloquear na mesma ordem que rank_group_join. A entrada consome o convite pelo trigger.
  if p_accept then
    perform 1 from rank_participants where profile_id = auth.uid() for update;
    select g.code into v_code from rank_groups g join rank_group_invites i on i.group_id = g.id
      where i.id = p_invite and i.recipient = auth.uid() for update of g, i;
    if not found then raise exception 'INVITE_UNAVAILABLE'; end if;
    return rank_group_join(v_code);
  end if;
  delete from rank_group_invites where id = p_invite and recipient = auth.uid();
  if not found then raise exception 'INVITE_UNAVAILABLE'; end if;
  return null;
end;
$$;

revoke all on function rank_group_clear_invite(), rank_group_candidates(uuid), rank_group_invite_friend(uuid,uuid),
  rank_group_inbox(), rank_group_respond(uuid,boolean) from public, anon, authenticated;
grant execute on function rank_group_candidates(uuid), rank_group_invite_friend(uuid,uuid),
  rank_group_inbox(), rank_group_respond(uuid,boolean) to authenticated;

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

-- Aplicar após 041. A avaliação individual só é visível ao autor.
create table if not exists public.personal_ratings (
  personal_id uuid not null references profiles(id) on delete cascade,
  student_id uuid not null references profiles(id) on delete cascade,
  stars smallint not null check (stars between 1 and 5),
  primary key(personal_id, student_id),
  check (personal_id <> student_id)
);
alter table public.personal_ratings enable row level security;
revoke all on public.personal_ratings from public, anon, authenticated;

create or replace function public.personal_rate(p_personal uuid, p_stars integer)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_stars is null or p_stars not between 1 and 5 then raise exception 'INVALID_RATING'; end if;
  perform 1 from profiles p join students s on s.profile_id = p.id and s.personal_id = p.personal_id
    where p.id = auth.uid() and p.role = 'aluno' and p.personal_id = p_personal and s.status = 'active'
    for share of p, s;
  if not found then raise exception 'NOT_LINKED'; end if;
  insert into personal_ratings(personal_id, student_id, stars) values(p_personal, auth.uid(), p_stars)
    on conflict(personal_id,student_id) do update set stars = excluded.stars;
end;
$$;

alter table public.personal_listings add column if not exists main_region smallint references rank_regions(id);
create or replace function public.personal_listing_regions(
  p_display_name text, p_cref text, p_about text, p_region_ids smallint[], p_online boolean, p_main integer
) returns void language plpgsql security definer set search_path = public as $$
begin
  perform personal_listing_save(p_display_name,p_cref,p_about,p_region_ids,p_online);
  update personal_listings set main_region = p_main
    where profile_id = auth.uid() and (p_main is null or p_main = any(region_ids));
  if not found then raise exception 'INVALID_REGION'; end if;
end;
$$;
create or replace function rank_personal_profiles(p_season date)
returns table (
  place integer, total integer, display_name text, slug text, score numeric, students integer, is_mine boolean, manual boolean,
  rating numeric, reviews integer, student_total integer, main_region smallint, regions smallint[], online boolean,
  linked boolean, can_rate boolean, my_stars smallint, contact_id uuid, request_id uuid, declined boolean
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
  select b.pos, b.lines, b.display_name, v.public_slug, b.score, b.n, coalesce(b.mine, false), b.manual,
    stars.mean, stars.n,
    (select count(*)::integer from students st where st.personal_id = b.profile_id and st.status = 'active'),
    case when l.main_region = any(l.region_ids) then l.main_region
         when cardinality(l.region_ids) = 1 then l.region_ids[1] end,
    coalesce(l.region_ids, '{}'::smallint[]), coalesce(l.online, false),
    coalesce(u.personal_id = b.profile_id, false),
    exists(select 1 from students st where st.profile_id = u.id and st.personal_id = b.profile_id
      and st.personal_id = u.personal_id and st.status = 'active' and u.role = 'aluno'),
    stars.mine,
    case when u.personal_id = b.profile_id then b.profile_id when u.role = 'aluno' and u.personal_id is null then l.profile_id end,
    case when c.status <> 'recusado' then c.id end, coalesce(c.status = 'recusado', false)
  from board b
  join profiles u on u.id = auth.uid()
  left join personal_listings l on l.profile_id = b.profile_id
  left join contact_requests c on c.personal_id = b.profile_id and c.student_id = u.id
    and c.created_at >= now() - interval '60 days'
  cross join lateral (
    select case when count(*) >= 3 then round(avg(t.stars),1) end as mean, count(*)::integer as n,
      max(t.stars) filter (where t.student_id = u.id) as mine
    from personal_ratings t where t.personal_id = b.profile_id
  ) stars
  left join public_personal_profiles v on v.id = b.profile_id
  where auth.uid() is not null and (b.pos <= 100 or b.mine)
  order by b.pos, b.display_name;
$$ language sql security definer stable set search_path = public;

revoke all on function personal_rate(uuid,integer), personal_listing_regions(text,text,text,smallint[],boolean,integer),
  rank_personal_profiles(date) from public, anon, authenticated;
grant execute on function personal_rate(uuid,integer), personal_listing_regions(text,text,text,smallint[],boolean,integer),
  rank_personal_profiles(date) to authenticated;

-- =========================================================
-- 043 — TREINO COM IA
-- Para quem treina sem personal: a IA monta o treino e revisa a semana.
-- ai_access diz até quando a pessoa tem o plano pago; ai_requests guarda cada pedido,
-- com o resultado e o consumo. Quem grava nas duas é só o servidor.
-- Igual à migration 043.
-- =========================================================


create table if not exists ai_access (
  profile_id uuid primary key references profiles(id) on delete cascade,
  until timestamptz not null,
  created_at timestamptz not null default now()
);

create table if not exists ai_requests (
  id uuid primary key default uuid_generate_v4(),
  profile_id uuid not null references profiles(id) on delete cascade,
  kind text not null check (kind in ('criar', 'revisar')),
  status text not null default 'pendente' check (status in ('pendente', 'pronto', 'usado', 'falhou')),
  -- Só na revisão: o treino revisado.
  workout_id uuid references workouts(id) on delete cascade,
  input jsonb not null default '{}',
  result jsonb,
  model text,
  input_tokens integer,
  output_tokens integer,
  created_at timestamptz not null default now()
);

create index if not exists idx_ai_requests_profile on ai_requests(profile_id, created_at desc);
create index if not exists idx_ai_requests_created on ai_requests(created_at);

alter table ai_access enable row level security;
alter table ai_requests enable row level security;

drop policy if exists "ai_access_select_own" on ai_access;
create policy "ai_access_select_own" on ai_access for select using (profile_id = auth.uid());
drop policy if exists "ai_requests_select_own" on ai_requests;
create policy "ai_requests_select_own" on ai_requests for select using (profile_id = auth.uid());

revoke all on ai_access, ai_requests from anon, authenticated;
grant select on ai_access, ai_requests to authenticated;

-- Abre um pedido, se a pessoa ainda tem direito. Tudo em uma transação com trava, para
-- dois toques seguidos não gastarem duas vezes. Os limites ficam aqui, e só aqui:
--   sem plano: 1 treino criado, uma vez só; revisão não
--   com plano: 4 treinos a cada 30 dias e 1 revisão a cada 7 dias
--   todos: 5 tentativas por dia, contando as que falharam, e p_daily_cap no app inteiro
-- Pedido que falhou não gasta o direito. Pendente há mais de 10 minutos conta como falha.
create or replace function ai_start(p_profile uuid, p_kind text, p_input jsonb, p_workout uuid, p_daily_cap integer)
returns uuid as $$
declare
  v_id uuid;
  v_paid boolean;
  v_used integer;
begin
  perform pg_advisory_xact_lock(hashtext('ai_start'));

  if not exists (select 1 from profiles where id = p_profile and role = 'aluno' and personal_id is null) then
    raise exception 'FORBIDDEN';
  end if;
  if exists (
    select 1 from ai_requests
    where profile_id = p_profile and status = 'pendente' and created_at > now() - interval '10 minutes'
  ) then
    raise exception 'IN_PROGRESS';
  end if;
  if (select count(*) from ai_requests where created_at > now() - interval '1 day') >= p_daily_cap then
    raise exception 'APP_BUSY';
  end if;
  if (select count(*) from ai_requests where profile_id = p_profile and created_at > now() - interval '1 day') >= 5 then
    raise exception 'TOO_MANY';
  end if;

  v_paid := exists (select 1 from ai_access where profile_id = p_profile and until > now());
  if p_kind = 'revisar' and not v_paid then
    raise exception 'PAID_ONLY';
  end if;

  select count(*) into v_used from ai_requests
  where profile_id = p_profile and kind = p_kind and status in ('pronto', 'usado')
    and (not v_paid or created_at > now() - case p_kind when 'criar' then interval '30 days' else interval '7 days' end);
  if not v_paid and v_used >= 1 then
    raise exception 'PAID_ONLY';
  end if;
  if v_paid and v_used >= (case p_kind when 'criar' then 4 else 1 end) then
    raise exception 'LIMIT_REACHED';
  end if;

  insert into ai_requests (profile_id, kind, input, workout_id)
  values (p_profile, p_kind, coalesce(p_input, '{}'), p_workout)
  returning id into v_id;
  return v_id;
end;
$$ language plpgsql security definer set search_path = public;

revoke all on function ai_start(uuid, text, jsonb, uuid, integer) from public, anon, authenticated;
grant execute on function ai_start(uuid, text, jsonb, uuid, integer) to service_role;


-- Aplicar após 044. Ordenar antes do limite para incluir os melhores de toda a busca.
create or replace function public.personal_search_rated(p_query text default '', p_region_id integer default null)
returns table (
  id uuid, display_name text, cref text, about text, region_ids smallint[], online boolean,
  avatar_url text, rating numeric, reviews integer
) language sql stable security definer set search_path = public as $$
  with search as (select lower(btrim(coalesce(p_query, ''))) as term)
  select l.profile_id, l.display_name, l.cref, l.about, l.region_ids, l.online,
    coalesce(p.avatar_url, p.brand_logo_url), stars.mean, stars.n
  from personal_listings l
  join profiles p on p.id = l.profile_id
  cross join search
  cross join lateral (
    select case when count(*) >= 3 then round(avg(t.stars), 1) end as mean, count(*)::integer as n
    from personal_ratings t where t.personal_id = l.profile_id
  ) stars
  where is_solo_student()
    and (p_region_id is null or p_region_id = any(l.region_ids) or l.online)
    and (term = '' or strpos(lower(l.display_name), term) > 0 or strpos(lower(l.cref), term) > 0)
  order by
    case when term = '' then stars.mean end desc nulls last,
    case when term = '' then stars.n end desc,
    coalesce(p_region_id = any(l.region_ids), false) desc,
    md5(l.profile_id::text || (now() at time zone 'America/Sao_Paulo')::date::text)
  limit 60;
$$;
revoke all on function public.personal_search_rated(text,integer) from public, anon, authenticated;
grant execute on function public.personal_search_rated(text,integer) to authenticated;


-- ---------------------------------------------------------
-- 048 — INDICAÇÃO DE AMIGOS
-- Igual à migration 048.
-- ---------------------------------------------------------
-- Quem entrou no app pelo link de amigo (/amigo/...) de outra pessoa. Uma linha por
-- conta nova. Apagar qualquer uma das contas apaga a linha; a medalha já ganha fica.
create table if not exists referrals (
  invited_id uuid primary key references profiles(id) on delete cascade,
  inviter_id uuid not null references profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  trained_at timestamptz, -- quando completou os 3 dias de treino; nulo = ainda não
  check (invited_id <> inviter_id)
);
create index if not exists idx_referrals_inviter on referrals(inviter_id);

-- Sem policy e sem grant: o app só chega aqui pelas funções abaixo.
alter table referrals enable row level security;
revoke all on referrals from anon, authenticated;

-- A medalha entra na mesma tabela das outras: uma por mês, sem pódio (place = 1).
alter table rank_medals drop constraint if exists rank_medals_kind_check;
alter table rank_medals add constraint rank_medals_kind_check
  check (kind in ('geral', 'regiao', 'aerobico', 'musculacao', 'constancia', 'regiao_campea', 'indicacao'));

-- Chamada logo depois de criar o perfil. Só vale para conta de aluno criada há menos
-- de um dia, uma vez só: quem já usava o app não conta como gente nova.
create or replace function referral_claim(p_code text)
returns boolean as $$
begin
  insert into referrals (invited_id, inviter_id)
  select p.id, c.profile_id
  from profiles p
  join rank_friend_codes c on c.code = p_code and c.profile_id <> p.id
  where p.id = auth.uid() and p.role = 'aluno' and p.created_at > now() - interval '1 day'
  on conflict do nothing;
  return found;
end;
$$ language plpgsql security definer set search_path = public;

-- Dias diferentes, no fuso de Brasília, em que a pessoa treinou desde que entrou: treino
-- concluído no app ou dia que valeu ponto no rank (20 minutos). Data antes da entrada ou
-- no futuro não conta, então os 3 dias precisam mesmo passar.
create or replace function referral_days(p_profile uuid, p_since timestamptz)
returns integer as $$
  select count(*)::integer from (
    select (l.completed_at at time zone 'America/Sao_Paulo')::date as day
    from workout_logs l join students s on s.id = l.student_id
    where s.profile_id = p_profile
    union
    select d.day from (
      select (a.started_at at time zone 'America/Sao_Paulo')::date as day,
        rank_minutes(range_agg(tstzrange(a.started_at, a.ended_at))) as minutes
      from rank_activities a where a.profile_id = p_profile group by 1
      union all
      select m.day, m.minutes from rank_manual_activities m
      where m.profile_id = p_profile and rank_manual_open()
    ) d group by d.day having sum(d.minutes) >= 20
  ) days
  where day between (p_since at time zone 'America/Sao_Paulo')::date and (now() at time zone 'America/Sao_Paulo')::date;
$$ language sql security definer stable set search_path = public;

-- Confere quem completou os 3 dias e entrega a medalha do mês a quem indicou. Sem
-- p_inviter, confere todos (rotina diária). Devolve quem acabou de ter amigo completando.
-- Quem indicou e saiu do rank fica esperando: a medalha é do rank.
create or replace function referral_settle(p_inviter uuid default null)
returns table (inviter_id uuid, friends integer, new_medal boolean) as $$
#variable_conflict use_column
begin
  return query
  with done as (
    update referrals r set trained_at = now()
    where r.trained_at is null
      and (p_inviter is null or r.inviter_id = p_inviter)
      and exists (select 1 from rank_participants p where p.profile_id = r.inviter_id)
      and referral_days(r.invited_id, r.created_at) >= 3
    returning r.inviter_id
  ), counted as (
    select d.inviter_id, count(*)::integer as n from done d group by 1
  ), medals as (
    insert into rank_medals (profile_id, season, kind, place, region_id)
    select p.profile_id, date_trunc('month', now() at time zone 'America/Sao_Paulo')::date, 'indicacao', 1, p.region_id
    from counted c join rank_participants p on p.profile_id = c.inviter_id
    on conflict do nothing
    returning profile_id
  )
  select c.inviter_id, c.n, m.profile_id is not null
  from counted c left join medals m on m.profile_id = c.inviter_id;
end;
$$ language plpgsql security definer set search_path = public;

-- Minhas indicações, só em números: não diz quem treinou nem quando.
create or replace function referral_mine()
returns table (waiting integer, trained integer) as $$
begin
  if auth.uid() is null then return; end if;
  perform referral_settle(auth.uid());
  return query
  select (count(*) filter (where r.trained_at is null))::integer, count(r.trained_at)::integer
  from referrals r where r.inviter_id = auth.uid();
end;
$$ language plpgsql security definer set search_path = public;

revoke all on function referral_claim(text), referral_days(uuid, timestamptz), referral_settle(uuid), referral_mine()
from public, anon, authenticated;
grant execute on function referral_claim(text), referral_mine() to authenticated;
grant execute on function referral_settle(uuid) to service_role;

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


-- 049 — Contadores da navegação.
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

-- 047 — Stories de treino nos grupos do ranking, com validade de 24 horas.

create table if not exists rank_group_stories (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references rank_participants(profile_id) on delete cascade,
  storage_path text not null unique,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours'),
  check (expires_at > created_at and expires_at <= created_at + interval '24 hours')
);

create table if not exists rank_group_story_groups (
  story_id uuid not null references rank_group_stories(id) on delete cascade,
  group_id uuid not null references rank_groups(id) on delete cascade,
  primary key (story_id, group_id)
);

create table if not exists rank_group_story_views (
  story_id uuid not null references rank_group_stories(id) on delete cascade,
  profile_id uuid not null references rank_participants(profile_id) on delete cascade,
  viewed_at timestamptz not null default now(),
  primary key (story_id, profile_id)
);

create table if not exists rank_group_story_comments (
  id uuid primary key default gen_random_uuid(),
  story_id uuid not null references rank_group_stories(id) on delete cascade,
  profile_id uuid not null references rank_participants(profile_id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);

create table if not exists rank_group_story_reactions (
  story_id uuid not null references rank_group_stories(id) on delete cascade,
  profile_id uuid not null references rank_participants(profile_id) on delete cascade,
  emoji text not null check (emoji in ('🔥', '💪', '👏', '❤️', '😍', '🚀')),
  created_at timestamptz not null default now(),
  primary key (story_id, profile_id)
);

create index if not exists idx_rank_group_story_groups_group on rank_group_story_groups(group_id, story_id);
create index if not exists idx_rank_group_story_comments_story on rank_group_story_comments(story_id, created_at);
create index if not exists idx_rank_group_story_reactions_story on rank_group_story_reactions(story_id, created_at);

alter table rank_group_stories enable row level security;
alter table rank_group_story_groups enable row level security;
alter table rank_group_story_views enable row level security;
alter table rank_group_story_comments enable row level security;
alter table rank_group_story_reactions enable row level security;
revoke all on rank_group_stories, rank_group_story_groups, rank_group_story_views,
  rank_group_story_comments, rank_group_story_reactions from anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('rank-group-stories', 'rank-group-stories', false, 20971520, array['image/png'])
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create or replace function rank_group_story_storage_readable(p_path text)
returns boolean as $$
  select auth.uid() is not null and exists (
    select 1
    from rank_group_stories s
    join rank_group_story_groups sg on sg.story_id = s.id
    join rank_group_members m on m.group_id = sg.group_id and m.profile_id = auth.uid()
    where s.storage_path = p_path and s.expires_at > now()
  );
$$ language sql security definer stable set search_path = public;

revoke all on function rank_group_story_storage_readable(text) from public, anon, authenticated;
grant execute on function rank_group_story_storage_readable(text) to authenticated;

drop policy if exists rank_group_story_upload on storage.objects;
create policy rank_group_story_upload on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'rank-group-stories'
    and auth.uid() is not null
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists rank_group_story_read on storage.objects;
create policy rank_group_story_read on storage.objects
  for select to authenticated
  using (
    bucket_id = 'rank-group-stories'
    and public.rank_group_story_storage_readable(name)
  );

drop policy if exists rank_group_story_delete_own on storage.objects;
create policy rank_group_story_delete_own on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'rank-group-stories'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create or replace function rank_group_story_create(p_storage_path text, p_group_ids uuid[])
returns uuid as $$
declare
  v_profile uuid := auth.uid();
  v_story uuid;
  v_group_count integer;
begin
  if v_profile is null then
    raise exception 'NOT_AUTHORIZED';
  end if;
  if p_storage_path is null or (storage.foldername(p_storage_path))[1] is distinct from v_profile::text then
    raise exception 'INVALID_IMAGE';
  end if;
  if coalesce(cardinality(p_group_ids), 0) not between 1 and 10 then
    raise exception 'INVALID_GROUPS';
  end if;
  if not exists (
    select 1 from storage.objects
    where bucket_id = 'rank-group-stories' and name = p_storage_path
  ) then
    raise exception 'IMAGE_NOT_FOUND';
  end if;

  select count(distinct m.group_id)::integer into v_group_count
  from rank_group_members m
  where m.profile_id = v_profile and m.group_id = any(p_group_ids);
  if v_group_count <> cardinality(p_group_ids) then
    raise exception 'NOT_GROUP_MEMBER';
  end if;

  insert into rank_group_stories (profile_id, storage_path, expires_at)
  values (v_profile, p_storage_path, now() + interval '24 hours')
  returning id into v_story;

  insert into rank_group_story_groups (story_id, group_id)
  select v_story, ids.group_id from unnest(p_group_ids) as ids(group_id);

  return v_story;
end;
$$ language plpgsql security definer set search_path = public;

create or replace function rank_group_story_accessible(p_story uuid)
returns boolean as $$
  select auth.uid() is not null and exists (
    select 1
    from rank_group_stories s
    join rank_group_story_groups sg on sg.story_id = s.id
    join rank_group_members m on m.group_id = sg.group_id and m.profile_id = auth.uid()
    where s.id = p_story and s.expires_at > now()
  );
$$ language sql security definer stable set search_path = public;

create or replace function rank_group_stories(p_group uuid)
returns table (
  id uuid,
  storage_path text,
  display_name text,
  created_at timestamptz,
  expires_at timestamptz,
  is_mine boolean,
  is_seen boolean,
  reaction_emojis text[],
  reaction_count integer,
  my_reaction text,
  comment_count integer
) as $$
  select s.id, s.storage_path, p.display_name, s.created_at, s.expires_at,
    s.profile_id = auth.uid(),
    exists (
      select 1 from rank_group_story_views v
      where v.story_id = s.id and v.profile_id = auth.uid()
    ),
    array(
      select r.emoji
      from rank_group_story_reactions r
      where r.story_id = s.id
      order by r.created_at desc, r.profile_id
      limit 2
    ),
    (select count(*)::integer from rank_group_story_reactions r where r.story_id = s.id),
    (select r.emoji from rank_group_story_reactions r where r.story_id = s.id and r.profile_id = auth.uid()),
    (select count(*)::integer from rank_group_story_comments c where c.story_id = s.id)
  from rank_group_story_groups sg
  join rank_group_stories s on s.id = sg.story_id
  join rank_participants p on p.profile_id = s.profile_id
  where sg.group_id = p_group and rank_in_group(p_group) and s.expires_at > now()
  order by s.created_at desc;
$$ language sql security definer stable set search_path = public;

create or replace function rank_group_story_view(p_story uuid)
returns void as $$
begin
  if not rank_group_story_accessible(p_story) then
    raise exception 'STORY_UNAVAILABLE';
  end if;
  insert into rank_group_story_views (story_id, profile_id)
  values (p_story, auth.uid())
  on conflict (story_id, profile_id) do nothing;
end;
$$ language plpgsql security definer set search_path = public;

create or replace function rank_group_story_comments(p_story uuid)
returns table (id uuid, display_name text, body text, created_at timestamptz, is_mine boolean) as $$
begin
  if not rank_group_story_accessible(p_story) then
    raise exception 'STORY_UNAVAILABLE';
  end if;
  return query
  select recent.id, recent.display_name, recent.body, recent.created_at, recent.profile_id = auth.uid()
  from (
    select c.id, p.display_name, c.body, c.created_at, c.profile_id
    from rank_group_story_comments c
    join rank_participants p on p.profile_id = c.profile_id
    where c.story_id = p_story
    order by c.created_at desc
    limit 50
  ) recent
  order by recent.created_at;
end;
$$ language plpgsql security definer stable set search_path = public;

create or replace function rank_group_story_comment(p_story uuid, p_body text)
returns void as $$
declare
  v_body text := btrim(coalesce(p_body, ''));
begin
  if not rank_group_story_accessible(p_story) then
    raise exception 'STORY_UNAVAILABLE';
  end if;
  if char_length(v_body) not between 1 and 500 then
    raise exception 'INVALID_COMMENT';
  end if;
  insert into rank_group_story_comments (story_id, profile_id, body)
  values (p_story, auth.uid(), v_body);
end;
$$ language plpgsql security definer set search_path = public;

create or replace function rank_group_story_reactions(p_story uuid)
returns table (emoji text, amount integer, mine boolean) as $$
begin
  if not rank_group_story_accessible(p_story) then
    raise exception 'STORY_UNAVAILABLE';
  end if;
  return query
  select r.emoji, count(*)::integer, bool_or(r.profile_id = auth.uid())
  from rank_group_story_reactions r
  where r.story_id = p_story
  group by r.emoji
  order by count(*) desc, r.emoji;
end;
$$ language plpgsql security definer stable set search_path = public;

create or replace function rank_group_story_react(p_story uuid, p_emoji text)
returns void as $$
begin
  if not rank_group_story_accessible(p_story) then
    raise exception 'STORY_UNAVAILABLE';
  end if;
  if p_emoji is not null and p_emoji not in ('🔥', '💪', '👏', '❤️', '😍', '🚀') then
    raise exception 'INVALID_REACTION';
  end if;
  if p_emoji is null then
    delete from rank_group_story_reactions where story_id = p_story and profile_id = auth.uid();
    return;
  end if;
  insert into rank_group_story_reactions (story_id, profile_id, emoji)
  values (p_story, auth.uid(), p_emoji)
  on conflict (story_id, profile_id) do update
    set emoji = excluded.emoji, created_at = now();
end;
$$ language plpgsql security definer set search_path = public;

revoke all on function
  rank_group_story_create(text, uuid[]), rank_group_story_accessible(uuid), rank_group_stories(uuid),
  rank_group_story_view(uuid), rank_group_story_comments(uuid), rank_group_story_comment(uuid, text),
  rank_group_story_reactions(uuid), rank_group_story_react(uuid, text)
from public, anon, authenticated;

grant execute on function
  rank_group_story_create(text, uuid[]), rank_group_stories(uuid), rank_group_story_view(uuid),
  rank_group_story_comments(uuid), rank_group_story_comment(uuid, text),
  rank_group_story_reactions(uuid), rank_group_story_react(uuid, text)
to authenticated;

-- 051 — Stories dos grupos: apagar o próprio story e limpar os arquivos vencidos.

-- Sem poder ver o próprio arquivo, a pessoa também não consegue apagá-lo.
drop policy if exists rank_group_story_read_own on storage.objects;
create policy rank_group_story_read_own on storage.objects
  for select to authenticated
  using (
    bucket_id = 'rank-group-stories'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create or replace function rank_group_story_delete(p_story uuid)
returns text as $$
declare
  v_path text;
begin
  delete from rank_group_stories
  where id = p_story and profile_id = auth.uid()
  returning storage_path into v_path;
  if v_path is null then
    raise exception 'STORY_UNAVAILABLE';
  end if;
  return v_path;
end;
$$ language plpgsql security definer set search_path = public;

-- Para a limpeza diária: tira os stories vencidos e devolve os arquivos que nenhum story usa mais
-- (vencidos, de quem saiu do rank, ou de envio que falhou). A folga de 1 hora protege o envio em andamento.
create or replace function rank_group_story_cleanup()
returns setof text as $$
begin
  delete from rank_group_stories where expires_at <= now();
  return query
  select o.name from storage.objects o
  where o.bucket_id = 'rank-group-stories'
    and o.created_at < now() - interval '1 hour'
    and not exists (select 1 from rank_group_stories s where s.storage_path = o.name)
  order by o.created_at
  limit 1000;
end;
$$ language plpgsql security definer set search_path = public;

revoke all on function rank_group_story_delete(uuid), rank_group_story_cleanup() from public, anon, authenticated;
grant execute on function rank_group_story_delete(uuid) to authenticated;
grant execute on function rank_group_story_cleanup() to service_role;


revoke all on function rank_account_friends(date) from public, anon, authenticated;
grant execute on function rank_account_friends(date) to authenticated;


-- 053 — Revisão de segurança. Fecha acessos que o app não usa. Pode ser rodada de novo.

-- Exercício criado por uma conta é só dela. Antes, chamando a API direto, qualquer conta
-- podia marcar o seu como público: ele aparecia para todos, com o link que quisesse.
drop policy if exists "exercises_insert_own" on exercises;
create policy "exercises_insert_own"
  on exercises for insert
  with check (created_by = auth.uid() and not is_public);

drop policy if exists "exercises_update_own" on exercises;
create policy "exercises_update_own"
  on exercises for update
  using (created_by = auth.uid())
  with check (created_by = auth.uid() and not is_public);

-- Só personal tem convite. Um aluno criando o dele passaria a ver os dados de quem aceitasse.
drop policy if exists "invites_all_personal_owns" on invites;
create policy "invites_all_personal_owns"
  on invites for all
  using (personal_id = auth.uid())
  with check (
    personal_id = auth.uid()
    and exists (select 1 from profiles p where p.id = auth.uid() and p.role = 'personal')
  );

-- As imagens continuam abrindo pelo link (o bucket é público). Isto só impede listar as
-- pastas, que têm o id das contas no nome.
drop policy if exists "avatars_public_select" on storage.objects;
drop policy if exists "avatars_select_own" on storage.objects;
create policy "avatars_select_own"
  on storage.objects for select
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "brand_logos_public_select" on storage.objects;
drop policy if exists "brand_logos_select_own" on storage.objects;
create policy "brand_logos_select_own"
  on storage.objects for select
  using (bucket_id = 'brand-logos' and (storage.foldername(name))[1] = auth.uid()::text);

-- Sem login, o app só lê a página pública do personal. A RLS já barrava o resto; agora
-- uma policy errada numa tabela não basta para expor dados a quem não entrou.
revoke all on all tables in schema public from anon;
grant select on public_personal_profiles to anon;
alter default privileges in schema public revoke all on tables from anon;

-- TRUNCATE ignora a RLS, e nenhuma tela usa estes três.
revoke truncate, references, trigger on all tables in schema public from authenticated;

-- Funções antigas: caminho de busca fixo e nada para quem não entrou.
do $$
declare
  f regprocedure;
begin
  for f in
    select oid from pg_proc
    where pronamespace = 'public'::regnamespace and proname in (
      'is_personal_of_student', 'is_owner_of_student', 'my_personal_id', 'is_personal_of_plan', 'is_aluno_of_plan',
      'is_personal_of_mesocycle', 'is_aluno_of_mesocycle', 'is_personal_of_challenge', 'is_participant_of_challenge',
      'create_training_plan', 'create_challenge', 'challenge_leaderboard'
    )
  loop
    execute format('alter function %s set search_path = public', f);
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated, service_role', f);
  end loop;
end $$;

-- Só os triggers usam estas duas, e trigger não depende de permissão de execução.
alter function enforce_student_plan_limit() set search_path = public;
alter function set_updated_at() set search_path = public;
revoke all on function enforce_student_plan_limit(), set_updated_at() from public, anon, authenticated;

