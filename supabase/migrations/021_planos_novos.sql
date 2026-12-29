-- Planos novos: Grátis até 3 alunos; Pro e Premium sem limite; página pública só no Premium.
-- Aplique junto com o deploy desta versão. Pode ser aplicada mais de uma vez.
-- Ninguém perde aluno nem dado: a página pública de quem não é Premium só deixa de abrir.

begin;

create or replace function enforce_student_plan_limit()
returns trigger as $$
declare
  v_plan plan_type;
  v_count integer;
  v_limit integer;
begin
  select plan into v_plan from profiles where id = new.personal_id;

  v_limit := case v_plan
    when 'free' then 3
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

-- Mesmas colunas de antes, então as permissões da view (migration 015) são mantidas.
create or replace view public_personal_profiles as
  select id, full_name, avatar_url, bio, phone, brand_color, brand_logo_url, public_slug
  from profiles
  where is_public_page_enabled = true and public_slug is not null
    and plan = 'premium';

commit;
