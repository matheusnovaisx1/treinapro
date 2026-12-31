-- 051 — Stories dos grupos: apagar o próprio story e limpar os arquivos vencidos.
begin;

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

commit;
