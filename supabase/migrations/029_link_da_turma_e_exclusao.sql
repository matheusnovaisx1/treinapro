-- =========================================================
-- 029 — Link da turma e exclusão da conta do personal
-- Rode no SQL Editor do Supabase ANTES de publicar o site, depois da 028. A versão
-- anterior do site continua funcionando. Pode ser aplicada mais de uma vez.
--
-- * o personal tem um link de convite que serve para todos os alunos;
-- * quando um personal exclui a conta, os alunos ficam com treinos e histórico.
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
