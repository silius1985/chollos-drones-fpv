-- Contador de miembros: público (solo el número) y estadísticas para el administrador
create or replace function public.member_count() returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from public.profiles where not banned
$$;
revoke all on function public.member_count() from public;
grant execute on function public.member_count() to anon, authenticated;

create or replace function public.admin_stats() returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Solo administradores'; end if;
  return json_build_object(
    'total',  (select count(*) from public.profiles),
    'confirmados', (select count(*) from auth.users where email_confirmed_at is not null),
    'hoy',    (select count(*) from public.profiles where created_at >= date_trunc('day', now() at time zone 'Europe/Madrid') at time zone 'Europe/Madrid'),
    'semana', (select count(*) from public.profiles where created_at >= now() - interval '7 days'),
    'mes',    (select count(*) from public.profiles where created_at >= now() - interval '30 days'),
    'videos', (select count(*) from public.videos where status = 'publicado'),
    'spots',  (select count(*) from public.spots where status = 'publicado'),
    'ultimos', (select coalesce(json_agg(r), '[]'::json) from (
        select p.username, p.created_at, p.country, p.points, (u.email_confirmed_at is not null) as confirmado
        from public.profiles p left join auth.users u on u.id = p.id
        order by p.created_at desc limit 50) r)
  );
end $$;
revoke all on function public.admin_stats() from public, anon;
grant execute on function public.admin_stats() to authenticated;
