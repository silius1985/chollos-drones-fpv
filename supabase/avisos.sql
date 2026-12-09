-- Avisos al administrador: cuántas cosas nuevas hay en el panel desde una fecha (solo números, nada privado)
create or replace function public.notify_counts(since timestamptz) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'videos',   (select count(*) from public.videos   where status = 'pendiente' and created_at > since),
    'spots',    (select count(*) from public.spots    where status = 'pendiente' and created_at > since),
    'anuncios', (select count(*) from public.listings where status = 'pendiente' and created_at > since),
    'eventos',  (select count(*) from public.events   where status = 'pendiente' and created_at > since),
    'posts',    (select count(*) from public.posts    where status = 'pendiente' and created_at > since),
    'denuncias',(select count(*) from public.reports  where created_at > since),
    'miembros', (select count(*) from public.profiles where created_at > since),
    'camisetas',(select count(*) from public.shirt_winners where created_at > since)
  )
$$;
revoke all on function public.notify_counts(timestamptz) from public;
grant execute on function public.notify_counts(timestamptz) to anon, authenticated;
