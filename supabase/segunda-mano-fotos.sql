-- Segunda mano estilo Wallapop: hasta 3 fotos por anuncio, el dueño puede editar y renovar,
-- y los anuncios que nadie actualiza en 30 días se borran solos (con sus fotos).

alter table public.listings add column if not exists photos text[] not null default '{}';
alter table public.listings add column if not exists updated_at timestamptz not null default now();
update public.listings set updated_at = created_at where updated_at > created_at + interval '1 minute' and photos = '{}';
do $$ begin
  alter table public.listings add constraint listings_photos_max check (cardinality(photos) <= 3);
exception when duplicate_object then null; end $$;

-- Cubo de fotos: público para ver, solo imágenes pequeñas (las fotos se comprimen en el móvil)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('anuncios', 'anuncios', true, 524288, array['image/webp','image/jpeg'])
on conflict (id) do update set public = true, file_size_limit = 524288, allowed_mime_types = array['image/webp','image/jpeg'];

-- Fotos pendientes de borrar (las borra la tarea automática "vigilante" con la clave pública)
create table if not exists public.photo_purge (path text primary key, added_at timestamptz not null default now());
alter table public.photo_purge enable row level security;
drop policy if exists pp_sel on public.photo_purge;
create policy pp_sel on public.photo_purge for select using (true);
grant select on public.photo_purge to anon, authenticated;

create or replace function public.my_photo_count(hours int) returns int
language sql stable security definer set search_path = public, storage as $$
  select count(*)::int from storage.objects
  where bucket_id = 'anuncios' and owner = auth.uid() and created_at > now() - make_interval(hours => hours)
$$;
grant execute on function public.my_photo_count(int) to authenticated;

drop policy if exists anuncios_ins on storage.objects;
create policy anuncios_ins on storage.objects for insert to authenticated with check (
  bucket_id = 'anuncios'
  and (storage.foldername(name))[1] = auth.uid()::text
  and not coalesce((select banned from public.profiles where id = auth.uid()), false)
  and public.my_photo_count(24) < 30
);
drop policy if exists anuncios_del_own on storage.objects;
create policy anuncios_del_own on storage.objects for delete to authenticated using (
  bucket_id = 'anuncios' and (storage.foldername(name))[1] = auth.uid()::text
);
drop policy if exists anuncios_del_purge on storage.objects;
create policy anuncios_del_purge on storage.objects for delete to anon, authenticated using (
  bucket_id = 'anuncios' and name in (select path from public.photo_purge)
);
drop policy if exists anuncios_sel on storage.objects;
create policy anuncios_sel on storage.objects for select using (bucket_id = 'anuncios');

-- Las fotos de un anuncio tienen que ser del propio usuario y estar en nuestro cubo
create or replace function public.listing_photos_ok(uid uuid, ph text[]) returns boolean
language sql immutable as $$
  select coalesce(bool_and(p like 'https://tazczpgmyztfzwdforah.supabase.co/storage/v1/object/public/anuncios/' || uid::text || '/%'), true)
  from unnest(ph) p
$$;

create or replace function public.listing_path(url text) returns text language sql immutable as $$
  select substring(url from '/object/public/anuncios/(.*)$')
$$;

-- Al crear: comprobar fotos (el resto lo hace generic_before_insert)
create or replace function public.listings_photos_bi() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not public.listing_photos_ok(new.user_id, new.photos) then raise exception 'Fotos no válidas'; end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists listings_photos_bi on public.listings;
create trigger listings_photos_bi before insert on public.listings for each row execute function public.listings_photos_bi();

-- Al editar (dueño): no puede tocar destacado, autor ni fecha; se vuelve a revisar el texto
create or replace function public.listings_bu() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.is_admin() then return new; end if;
  if old.status not in ('publicado','vendido') then raise exception 'Este anuncio no se puede editar'; end if;
  new.user_id := old.user_id; new.created_at := old.created_at; new.featured_until := old.featured_until;
  if not public.listing_photos_ok(old.user_id, new.photos) then raise exception 'Fotos no válidas'; end if;
  if public.has_blocked_word(coalesce(new.title,'') || ' ' || coalesce(new.description,'')) then new.status := 'pendiente'; end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists listings_bu on public.listings;
create trigger listings_bu before update on public.listings for each row execute function public.listings_bu();

-- Fotos que dejan de usarse (quitadas al editar o anuncio borrado) → a la lista de borrado
create or replace function public.listings_photos_gone() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.photo_purge(path)
  select public.listing_path(p) from unnest(old.photos) p
  where public.listing_path(p) is not null and (TG_OP = 'DELETE' or not (p = any(new.photos)))
  on conflict do nothing;
  return null;
end $$;
drop trigger if exists listings_photos_gone on public.listings;
create trigger listings_photos_gone after update or delete on public.listings for each row execute function public.listings_photos_gone();

-- Limpieza diaria: anuncios sin actualizar en 30 días, fotos huérfanas y lista de borrado ya hecha
create or replace function public.cleanup_listings() returns void
language plpgsql security definer set search_path = public, storage as $$
begin
  delete from public.listings where updated_at < now() - interval '30 days' and coalesce(featured_until, now() - interval '1 day') < now();
  insert into public.photo_purge(path)
  select o.name from storage.objects o
  where o.bucket_id = 'anuncios' and o.created_at < now() - interval '1 day'
    and not exists (select 1 from public.listings l, unnest(l.photos) p where public.listing_path(p) = o.name)
  on conflict do nothing;
  delete from public.photo_purge pp where not exists (select 1 from storage.objects o where o.bucket_id = 'anuncios' and o.name = pp.path);
end $$;

create extension if not exists pg_cron;
select cron.unschedule('limpieza-anuncios') where exists (select 1 from cron.job where jobname = 'limpieza-anuncios');
select cron.schedule('limpieza-anuncios', '35 4 * * *', $$select public.cleanup_listings()$$);

-- El dueño puede editar y renovar; si el texto lleva palabras bloqueadas pasa a revisión
drop policy if exists upd_own on public.listings;
create policy upd_own on public.listings for update using (user_id = auth.uid()) with check (user_id = auth.uid() and status in ('publicado','vendido','pendiente'));
