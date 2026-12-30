-- =========================================================
-- 027: o desafio conta o treino no dia de Brasília
-- Antes usava o dia em UTC, e o treino feito depois das 21h caía no dia seguinte.
-- Só troca a função. Pode rodar de novo, antes ou depois de publicar o site.
-- =========================================================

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
