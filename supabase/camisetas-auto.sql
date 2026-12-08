-- RadarFPV · camisetas automáticas
-- Cada día: los nuevos pilotos que entran en "las 50 primeras".
-- Cada día 1 de mes: los 3 vídeos más votados del mes anterior y el sorteo de 5 camisetas.
-- A cada ganador le llega un mensaje a su buzón de RadarFPV pidiéndole talla y dirección.
-- El admin solo tiene que enviar las camisetas y marcarlas como enviadas.

create table if not exists public.shirt_winners (
  id bigint generated always as identity primary key,
  month date not null,
  kind text not null check (kind in ('primeros50','video_mes','sorteo')),
  user_id uuid not null references public.profiles(id) on delete cascade,
  video_id bigint references public.videos(id) on delete set null,
  shipped boolean not null default false,
  created_at timestamptz not null default now(),
  unique (kind, month, user_id)
);
alter table public.shirt_winners enable row level security;
drop policy if exists sw_admin on public.shirt_winners;
create policy sw_admin on public.shirt_winners for all using (public.is_admin()) with check (public.is_admin());
grant select, update on public.shirt_winners to authenticated;

-- Lista pública (solo nombre de piloto, sin correos) para la página de Recompensas
create or replace view public.shirt_winners_public with (security_invoker = false) as
  select w.month, w.kind, p.username, w.created_at from public.shirt_winners w join public.profiles p on p.id = w.user_id
  order by w.created_at desc limit 60;
grant select on public.shirt_winners_public to anon, authenticated;

create or replace function public.notify_winner(uid uuid, txt text) returns void
language plpgsql security definer set search_path = public as $$
declare adm uuid;
begin
  select id into adm from public.profiles where is_admin order by created_at limit 1;
  if adm is null or adm = uid then return; end if;
  insert into public.messages (from_user, to_user, body) values (adm, uid, txt);
end $$;

-- Las 50 primeras: vídeo publicado hace más de 7 días y que no se haya ocultado
create or replace function public.run_first50() returns int
language plpgsql security definer set search_path = public as $$
declare r record; n int := 0; total int;
begin
  select count(*) into total from public.shirt_winners where kind = 'primeros50';
  for r in
    select distinct on (v.user_id) v.user_id, v.id as vid, v.published_at
    from public.videos v join public.profiles p on p.id = v.user_id
    where v.status = 'publicado' and v.published_at < now() - interval '7 days' and not p.banned
      and not exists (select 1 from public.shirt_winners w where w.kind = 'primeros50' and w.user_id = v.user_id)
    order by v.user_id, v.published_at
  loop
    exit when total + n >= 50;
    insert into public.shirt_winners (month, kind, user_id, video_id) values (date_trunc('month', now())::date, 'primeros50', r.user_id, r.vid) on conflict do nothing;
    perform public.notify_winner(r.user_id, '¡Enhorabuena! Eres uno de los 50 primeros pilotos con vídeo en RadarFPV y te has ganado una camiseta. Responde a este mensaje con tu talla (S, M, L, XL o XXL), tu nombre y tu dirección de envío.');
    n := n + 1;
  end loop;
  return n;
end $$;

-- Vídeo del mes y sorteo del mes anterior (se hace una sola vez por mes)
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
  for r in
    with t as (
      select user_id from public.videos where status = 'publicado' and created_at >= m and created_at < m + interval '1 month'
      union all select user_id from public.spots where status = 'publicado' and created_at >= m and created_at < m + interval '1 month'
      union all select user_id from public.events where status = 'publicado' and created_at >= m and created_at < m + interval '1 month'
      union all select user_id from public.listings where status in ('publicado','vendido') and created_at >= m and created_at < m + interval '1 month'
      union all select user_id from public.posts where status = 'publicado' and created_at >= m and created_at < m + interval '1 month'
    ), c as (select user_id, count(*) as k from t group by user_id)
    select c.user_id from c join public.profiles p on p.id = c.user_id
    where not p.banned and not p.is_admin
      and not exists (select 1 from public.shirt_winners w where w.month = m and w.user_id = c.user_id)
    order by -ln(random()) / c.k limit 5
  loop
    insert into public.shirt_winners (month, kind, user_id) values (m, 'sorteo', r.user_id) on conflict do nothing;
    perform public.notify_winner(r.user_id, '¡Has ganado una camiseta en el sorteo mensual de RadarFPV! Gracias por participar. Responde a este mensaje con tu talla (S, M, L, XL o XXL), tu nombre y tu dirección de envío.');
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.run_first50(), public.run_monthly_shirts(), public.notify_winner(uuid, text) from public, anon, authenticated;

-- Programación automática (pg_cron)
create extension if not exists pg_cron;
select cron.unschedule(jobid) from cron.job where jobname in ('camisetas-50-primeras', 'camisetas-mensual');
select cron.schedule('camisetas-50-primeras', '20 3 * * *', $$select public.run_first50()$$);
select cron.schedule('camisetas-mensual', '10 0 1 * *', $$select public.run_monthly_shirts()$$);
select jobname, schedule from cron.job;
