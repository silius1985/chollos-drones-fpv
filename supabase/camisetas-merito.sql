-- Camisetas del mes por méritos, sin azar (un sorteo con premio exige trámites y tasas de juego).
-- Los 5 pilotos que más han aportado ese mes: vídeo 5 · spot 5 · evento 3 · chollo 2 · anuncio 1 · publicación 1.
create or replace function public.top_contributors(m date, n int default 5)
returns table (user_id uuid, score bigint)
language sql stable security definer set search_path = public as $$
  with t as (
    select user_id, 5 as s, created_at from public.videos where status = 'publicado' and created_at >= m and created_at < m + interval '1 month'
    union all select user_id, 5, created_at from public.spots where status = 'publicado' and created_at >= m and created_at < m + interval '1 month'
    union all select user_id, 3, created_at from public.events where status = 'publicado' and created_at >= m and created_at < m + interval '1 month'
    union all select user_id, 2, created_at from public.user_deals where status in ('publicado','agotado') and created_at >= m and created_at < m + interval '1 month'
    union all select user_id, 1, created_at from public.listings where status in ('publicado','vendido') and created_at >= m and created_at < m + interval '1 month'
    union all select user_id, 1, created_at from public.posts where status = 'publicado' and created_at >= m and created_at < m + interval '1 month'
  )
  select t.user_id, sum(t.s)::bigint as score
  from t join public.profiles p on p.id = t.user_id
  where not p.banned and not p.is_admin
    and not exists (select 1 from public.shirt_winners w where w.month = m and w.user_id = t.user_id)
  group by t.user_id order by score desc, min(t.created_at) limit n
$$;
revoke execute on function public.top_contributors(date, int) from public, anon, authenticated;

create or replace function public.run_monthly_shirts() returns int
language plpgsql security definer set search_path = public as $$
declare m date := (date_trunc('month', now()) - interval '1 month')::date; r record; n int := 0;
begin
  if exists (select 1 from public.shirt_winners where month = m and kind in ('video_mes','sorteo')) then return 0; end if;
  for r in
    select v.id as vid, v.user_id, count(vv.*) as votes
    from public.videos v join public.profiles p on p.id = v.user_id
    join public.video_votes vv on vv.video_id = v.id and vv.created_at >= m and vv.created_at < m + interval '1 month'
    where v.status = 'publicado' and not p.banned
    group by v.id, v.user_id order by votes desc, min(v.published_at) limit 3
  loop
    insert into public.shirt_winners (month, kind, user_id, video_id) values (m, 'video_mes', r.user_id, r.vid) on conflict do nothing;
    perform public.notify_winner(r.user_id, '¡Tu vídeo ha sido uno de los 3 más votados del mes en RadarFPV y has ganado una camiseta! Responde a este mensaje con tu talla (S, M, L, XL o XXL), tu nombre y tu dirección de envío.');
    n := n + 1;
  end loop;
  -- (el tipo se sigue llamando 'sorteo' en la base de datos, pero ya no hay azar: es el top de aportaciones)
  for r in select * from public.top_contributors(m, 5) loop
    insert into public.shirt_winners (month, kind, user_id) values (m, 'sorteo', r.user_id) on conflict do nothing;
    perform public.notify_winner(r.user_id, '¡Has sido uno de los 5 pilotos que más han aportado este mes a RadarFPV y has ganado una camiseta! Responde a este mensaje con tu talla (S, M, L, XL o XXL), tu nombre y tu dirección de envío.');
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.run_monthly_shirts() from public, anon, authenticated;

-- La herramienta manual del admin también deja de ser al azar
create or replace function public.admin_monthly_draw(n int default 5, m date default (date_trunc('month', now()) - interval '1 month')::date)
returns table (username text, email text, tickets bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Solo administradores'; end if;
  return query select p.username, u.email::text, t.score from public.top_contributors(m, n) t
    join public.profiles p on p.id = t.user_id join auth.users u on u.id = t.user_id order by t.score desc;
end $$;
grant execute on function public.admin_monthly_draw(int, date) to authenticated;
