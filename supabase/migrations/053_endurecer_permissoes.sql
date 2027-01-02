-- 053 — Revisão de segurança. Fecha acessos que o app não usa. Pode ser rodada de novo.
begin;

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

commit;
