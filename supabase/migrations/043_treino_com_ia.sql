-- =========================================================
-- 043 — TREINO COM IA
-- Para quem treina sem personal: a IA monta o treino e revisa a semana.
-- ai_access diz até quando a pessoa tem o plano pago; ai_requests guarda cada pedido,
-- com o resultado e o consumo. Quem grava nas duas é só o servidor.
-- Pode ser rodada mais de uma vez. Rode ANTES de definir ANTHROPIC_API_KEY no Vercel.
-- =========================================================

begin;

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

commit;
