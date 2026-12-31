-- Executar após 032 e 036. Respeita a moderação de fotos também na busca.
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
revoke all on function public.rank_friend_search(text) from public, anon;
grant execute on function public.rank_friend_search(text) to authenticated;
