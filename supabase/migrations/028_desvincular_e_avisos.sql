-- =========================================================
-- 028 — Desvincular aluno, trocar de personal e avisos na hora
-- Rode no SQL Editor do Supabase ANTES de publicar o site, depois da 026. A versão
-- anterior do site continua funcionando. Pode ser aplicada mais de uma vez.
--
-- * aluno e personal podem encerrar o vínculo; treinos e histórico ficam com o aluno;
-- * o aluno pode trocar de personal pelo convite, tudo ou nada;
-- * quem não é mais o personal deixa de criar treino e mandar mensagem para o aluno;
-- * base para avisar no celular uma única vez por acontecimento.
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
