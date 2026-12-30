-- Aplicar após a 031, antes de publicar a busca por apelido.
create or replace function public.rank_friend_search(p_query text)
returns table (profile_code uuid, display_name text, photo text, status text)
language sql stable security definer set search_path = public as $$
  select p.profile_code, p.display_name, case when p.show_photo then a.photo_name end,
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
