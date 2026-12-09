-- RadarFPV · base de datos (Supabase / Postgres)
-- Cuentas de pilotos, vídeos, spots, segunda mano, eventos, comunidad, votos, denuncias y puntos.
-- Moderación: los enlaces de YouTube/Vimeo se publican solos si pasan el filtro;
-- los vídeos subidos a la web quedan pendientes hasta que un admin los apruebe.

-- ───────────── Perfiles ─────────────
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique check (char_length(username) between 2 and 40),
  country text default 'ES',
  region text,
  bio text check (char_length(bio) <= 500),
  pilot_listed boolean default false,          -- aparece en "Pilotos para contratar"
  specialty text,
  rates text,
  operator_no text,
  points int not null default 0,
  is_admin boolean not null default false,
  banned boolean not null default false,
  created_at timestamptz not null default now()
);

-- Crear perfil automáticamente al registrarse
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, username)
  values (new.id, coalesce(nullif(new.raw_user_meta_data->>'username',''), split_part(new.email,'@',1) || '_' || substr(new.id::text,1,4)))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false)
$$;

create or replace function public.add_points(uid uuid, n int) returns void
language sql security definer set search_path = public as $$
  update public.profiles set points = greatest(0, points + n) where id = uid
$$;
revoke execute on function public.add_points(uuid,int) from public, anon, authenticated;

-- Filtro de palabras (insultos, spam, enlaces raros). Ampliable desde el panel.
create table if not exists public.blocked_words (word text primary key);
insert into public.blocked_words(word) values
 ('puta'),('puto'),('gilipollas'),('maricon'),('mierda'),('cabron'),('zorra'),('nazi'),
 ('porn'),('xxx'),('casino'),('apuestas'),('bitcoin'),('crypto'),('viagra'),('onlyfans'),('telegram.me'),('t.me/'),('bit.ly')
on conflict do nothing;

create or replace function public.has_blocked_word(t text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.blocked_words w where lower(coalesce(t,'')) like '%' || w.word || '%')
$$;

-- Límite antispam: máximo n publicaciones por día en una tabla
create or replace function public.check_rate(tbl text, uid uuid, n int) returns void
language plpgsql security definer set search_path = public as $$
declare c int;
begin
  if (select banned from public.profiles where id = uid) then raise exception 'Cuenta bloqueada'; end if;
  execute format('select count(*) from public.%I where user_id = $1 and created_at > now() - interval ''1 day''', tbl) into c using uid;
  if c >= n then raise exception 'Has llegado al límite de % publicaciones al día', n; end if;
end $$;

-- ───────────── Vídeos ─────────────
create table if not exists public.videos (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 3 and 120),
  kind text not null default 'Freestyle',
  spot text,
  source text not null default 'link' check (source in ('link','upload')),
  url text,                 -- YouTube / Vimeo
  file_key text,            -- vídeo subido (Cloudflare R2)
  status text not null default 'pendiente' check (status in ('publicado','pendiente','rechazado','oculto')),
  created_at timestamptz not null default now(),
  published_at timestamptz
);

create or replace function public.videos_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.user_id := auth.uid();
  perform public.check_rate('videos', new.user_id, 3);
  if new.source = 'link' then
    if new.url !~* '^https://(www\.|m\.)?(youtube\.com/(watch\?v=|shorts/)|youtu\.be/|vimeo\.com/)' then
      raise exception 'El enlace debe ser de YouTube o Vimeo';
    end if;
    new.status := case when public.has_blocked_word(new.title || ' ' || coalesce(new.spot,'')) then 'pendiente' else 'publicado' end;
  else
    if new.file_key is null or new.file_key not like 'u/' || new.user_id::text || '/%'
       or new.url is distinct from 'https://radarfpv-videos.siliusfpv.workers.dev/v/' || new.file_key then
      raise exception 'Subida de vídeo no válida';
    end if;
    new.status := 'pendiente';   -- subidas directas: siempre con aprobación del admin
  end if;
  new.published_at := case when new.status = 'publicado' then now() end;
  return new;
end $$;
drop trigger if exists videos_bi on public.videos;
create trigger videos_bi before insert on public.videos for each row execute function public.videos_before_insert();

-- ───────────── Spots ─────────────
create table if not exists public.spots (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 80),
  place text,
  country text not null default 'ES',
  lat double precision not null check (lat between -90 and 90),
  lon double precision not null check (lon between -180 and 180),
  type text not null default 'Campo abierto',
  notes text check (char_length(notes) <= 600),
  zone_info text,           -- resumen informativo de zonas (ZEPA, parque natural...) para mostrarlo
  status text not null default 'publicado' check (status in ('publicado','pendiente','rechazado','oculto')),
  confirmations int not null default 0,
  created_at timestamptz not null default now()
);

create or replace function public.spots_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.user_id := auth.uid();
  new.confirmations := 0;
  perform public.check_rate('spots', new.user_id, 5);
  -- Duplicado: otro spot a menos de ~150 m
  if exists (select 1 from public.spots s where s.status <> 'rechazado'
             and abs(s.lat - new.lat) < 0.00135 and abs(s.lon - new.lon) < 0.0019) then
    raise exception 'Ya hay un spot en ese mismo sitio';
  end if;
  new.status := case when public.has_blocked_word(new.name || ' ' || coalesce(new.notes,'')) then 'pendiente' else 'publicado' end;
  return new;
end $$;
drop trigger if exists spots_bi on public.spots;
create trigger spots_bi before insert on public.spots for each row execute function public.spots_before_insert();

create table if not exists public.spot_confirmations (
  spot_id bigint references public.spots(id) on delete cascade,
  user_id uuid default auth.uid() references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (spot_id, user_id)
);
create or replace function public.spot_confirm_after() returns trigger
language plpgsql security definer set search_path = public as $$
declare owner uuid; c int;
begin
  update public.spots set confirmations = confirmations + 1 where id = new.spot_id returning user_id, confirmations into owner, c;
  if c = 3 then perform public.add_points(owner, 50); end if;   -- +50 al confirmarlo 3 pilotos
  return new;
end $$;
drop trigger if exists spot_confirm_ai on public.spot_confirmations;
create trigger spot_confirm_ai after insert on public.spot_confirmations for each row execute function public.spot_confirm_after();

-- ───────────── Segunda mano, eventos y comunidad ─────────────
create table if not exists public.listings (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 3 and 100),
  category text not null default 'Drones',
  price numeric(10,2) not null check (price >= 0 and price < 100000),
  city text,
  condition text,
  description text check (char_length(description) <= 1500),
  featured_until timestamptz,
  status text not null default 'publicado' check (status in ('publicado','pendiente','rechazado','oculto','vendido')),
  created_at timestamptz not null default now()
);
create table if not exists public.events (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 3 and 120),
  starts_on date not null,
  place text not null,
  type text not null default 'Quedada',
  price text,
  url text,
  status text not null default 'publicado' check (status in ('publicado','pendiente','rechazado','oculto')),
  created_at timestamptz not null default now()
);
create table if not exists public.posts (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 2 and 2000),
  status text not null default 'publicado' check (status in ('publicado','pendiente','rechazado','oculto')),
  created_at timestamptz not null default now()
);

create or replace function public.generic_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare txt text;
begin
  new.user_id := auth.uid();
  perform public.check_rate(TG_TABLE_NAME, new.user_id, case TG_TABLE_NAME when 'posts' then 10 else 5 end);
  txt := coalesce(to_jsonb(new)->>'title','') || ' ' || coalesce(to_jsonb(new)->>'description','') || ' ' || coalesce(to_jsonb(new)->>'body','');
  new.status := case when public.has_blocked_word(txt) then 'pendiente' else 'publicado' end;
  return new;
end $$;
drop trigger if exists listings_bi on public.listings;
create trigger listings_bi before insert on public.listings for each row execute function public.generic_before_insert();
drop trigger if exists events_bi on public.events;
create trigger events_bi before insert on public.events for each row execute function public.generic_before_insert();
drop trigger if exists posts_bi on public.posts;
create trigger posts_bi before insert on public.posts for each row execute function public.generic_before_insert();

-- ───────────── Puntos al publicar ─────────────
create or replace function public.award_on_publish() returns trigger
language plpgsql security definer set search_path = public as $$
declare pts int := case TG_TABLE_NAME when 'videos' then 50 when 'events' then 30 when 'posts' then 5 else 0 end;
begin
  if pts > 0 and new.status = 'publicado' and (TG_OP = 'INSERT' or old.status <> 'publicado') then
    perform public.add_points(new.user_id, pts);
    if TG_TABLE_NAME = 'videos' and TG_OP = 'UPDATE' then
      update public.videos set published_at = now() where id = new.id and published_at is null;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists videos_pts on public.videos;
create trigger videos_pts after insert or update of status on public.videos for each row execute function public.award_on_publish();
drop trigger if exists events_pts on public.events;
create trigger events_pts after insert or update of status on public.events for each row execute function public.award_on_publish();
drop trigger if exists posts_pts on public.posts;
create trigger posts_pts after insert or update of status on public.posts for each row execute function public.award_on_publish();

-- ───────────── Votos (vídeo del mes) y denuncias ─────────────
create table if not exists public.video_votes (
  video_id bigint references public.videos(id) on delete cascade,
  user_id uuid default auth.uid() references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (video_id, user_id)
);
create table if not exists public.reports (
  id bigint generated always as identity primary key,
  item_type text not null check (item_type in ('videos','spots','listings','events','posts')),
  item_id bigint not null,
  user_id uuid default auth.uid() references public.profiles(id) on delete cascade,
  reason text check (char_length(reason) <= 300),
  created_at timestamptz not null default now(),
  unique (item_type, item_id, user_id)
);
-- 3 denuncias de usuarios distintos → se oculta solo hasta que lo revise el admin
create or replace function public.report_after() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.reports where item_type = new.item_type and item_id = new.item_id) >= 3 then
    execute format('update public.%I set status = ''oculto'' where id = $1 and status = ''publicado''', new.item_type) using new.item_id;
  end if;
  return new;
end $$;
drop trigger if exists reports_ai on public.reports;
create trigger reports_ai after insert on public.reports for each row execute function public.report_after();

-- ───────────── Mensajes (contactar con vendedor o piloto) ─────────────
create table if not exists public.messages (
  id bigint generated always as identity primary key,
  from_user uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  to_user uuid not null references public.profiles(id) on delete cascade,
  listing_id bigint references public.listings(id) on delete set null,
  body text not null check (char_length(body) between 1 and 2000),
  read boolean not null default false,
  created_at timestamptz not null default now()
);

-- ───────────── Vistas: ranking mensual y camisetas ─────────────
create or replace view public.video_ranking_month with (security_invoker = true) as
  select v.id, v.title, v.user_id, p.username, count(vv.*) as votes
  from public.videos v
  join public.profiles p on p.id = v.user_id
  left join public.video_votes vv on vv.video_id = v.id and vv.created_at >= date_trunc('month', now())
  where v.status = 'publicado'
  group by v.id, p.username;

-- Camisetas: los 50 primeros pilotos con un vídeo publicado que lleve 7 días sin ser ocultado (solo admin)
create or replace function public.admin_shirt_winners()
returns table (user_id uuid, username text, email text, video_id bigint, title text, published_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Solo administradores'; end if;
  return query
    select * from (
      select distinct on (v.user_id) v.user_id, p.username, u.email::text, v.id, v.title, v.published_at
      from public.videos v join public.profiles p on p.id = v.user_id join auth.users u on u.id = v.user_id
      where v.status = 'publicado' and v.published_at < now() - interval '7 days'
      order by v.user_id, v.published_at
    ) t order by t.published_at limit 50;
end $$;

-- ───────────── Seguridad (RLS) ─────────────
alter table public.profiles enable row level security;
alter table public.videos enable row level security;
alter table public.spots enable row level security;
alter table public.spot_confirmations enable row level security;
alter table public.listings enable row level security;
alter table public.events enable row level security;
alter table public.posts enable row level security;
alter table public.video_votes enable row level security;
alter table public.reports enable row level security;
alter table public.messages enable row level security;
alter table public.blocked_words enable row level security;

-- Perfiles: públicos; cada uno edita el suyo (sin poder tocar puntos, admin ni bloqueo)
drop policy if exists p_sel on public.profiles; create policy p_sel on public.profiles for select using (true);
drop policy if exists p_upd on public.profiles; create policy p_upd on public.profiles for update using (id = auth.uid() or public.is_admin());

-- Contenido: se ve lo publicado, lo propio y todo si eres admin
do $$ declare t text; begin
  foreach t in array array['videos','spots','listings','events','posts'] loop
    execute format('drop policy if exists sel on public.%I', t);
    execute format('create policy sel on public.%I for select using (status in (''publicado'',''vendido'') or user_id = auth.uid() or public.is_admin())', t);
    execute format('drop policy if exists ins on public.%I', t);
    execute format('create policy ins on public.%I for insert to authenticated with check (auth.uid() is not null and not coalesce((select banned from public.profiles where id = auth.uid()), false))', t);
    execute format('drop policy if exists del on public.%I', t);
    execute format('create policy del on public.%I for delete using (user_id = auth.uid() or public.is_admin())', t);
    execute format('drop policy if exists upd on public.%I', t);
    execute format('create policy upd on public.%I for update using (public.is_admin())', t);
  end loop;
end $$;
-- El dueño de un anuncio puede marcarlo como vendido
drop policy if exists upd_own on public.listings;
create policy upd_own on public.listings for update using (user_id = auth.uid()) with check (user_id = auth.uid() and status in ('publicado','vendido'));

-- Votos: uno por vídeo, no a tu propio vídeo, cuenta con más de 24 h
drop policy if exists v_sel on public.video_votes; create policy v_sel on public.video_votes for select using (true);
drop policy if exists v_ins on public.video_votes; create policy v_ins on public.video_votes for insert to authenticated with check (
  user_id = auth.uid()
  and not exists (select 1 from public.videos v where v.id = video_id and v.user_id = auth.uid())
  and exists (select 1 from public.profiles p where p.id = auth.uid() and p.created_at < now() - interval '1 day' and not p.banned));
drop policy if exists v_del on public.video_votes; create policy v_del on public.video_votes for delete using (user_id = auth.uid());

drop policy if exists sc_sel on public.spot_confirmations; create policy sc_sel on public.spot_confirmations for select using (true);
drop policy if exists sc_ins on public.spot_confirmations; create policy sc_ins on public.spot_confirmations for insert to authenticated with check (
  user_id = auth.uid() and not exists (select 1 from public.spots s where s.id = spot_id and s.user_id = auth.uid()));

drop policy if exists r_ins on public.reports; create policy r_ins on public.reports for insert to authenticated with check (user_id = auth.uid());
drop policy if exists r_sel on public.reports; create policy r_sel on public.reports for select using (public.is_admin());

drop policy if exists m_sel on public.messages; create policy m_sel on public.messages for select using (from_user = auth.uid() or to_user = auth.uid());
drop policy if exists m_ins on public.messages; create policy m_ins on public.messages for insert to authenticated with check (from_user = auth.uid() and to_user <> auth.uid());
drop policy if exists m_upd on public.messages; create policy m_upd on public.messages for update using (to_user = auth.uid());

drop policy if exists bw_all on public.blocked_words; create policy bw_all on public.blocked_words for all using (public.is_admin()) with check (public.is_admin());

-- ───────────── Permisos de la API ─────────────
grant usage on schema public to anon, authenticated;
grant select on public.profiles, public.videos, public.spots, public.listings, public.events, public.posts,
  public.video_votes, public.spot_confirmations, public.video_ranking_month to anon, authenticated;
grant insert, delete on public.videos, public.spots, public.listings, public.events, public.posts,
  public.video_votes, public.spot_confirmations to authenticated;
grant update on public.videos, public.spots, public.listings, public.events, public.posts to authenticated;
grant insert on public.reports to authenticated;
grant select on public.reports to authenticated;
grant select, insert, update on public.messages to authenticated;
grant select, insert, delete on public.blocked_words to authenticated;
-- Perfiles: solo estas columnas se pueden editar desde la web
revoke update on public.profiles from anon, authenticated;
grant update (username, country, region, bio, pilot_listed, specialty, rates, operator_no) on public.profiles to authenticated;
-- Los admins cambian estados y bloqueos con estas funciones
create or replace function public.admin_set_status(tbl text, item bigint, new_status text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Solo administradores'; end if;
  if tbl not in ('videos','spots','listings','events','posts') then raise exception 'Tabla no válida'; end if;
  execute format('update public.%I set status = $1 where id = $2', tbl) using new_status, item;
end $$;
create or replace function public.admin_ban(uid uuid, b boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Solo administradores'; end if;
  update public.profiles set banned = b where id = uid;
end $$;
grant execute on function public.admin_set_status(text,bigint,text), public.admin_ban(uuid,boolean), public.admin_shirt_winners() to authenticated;
grant usage on all sequences in schema public to authenticated;

-- ───────────── Cambios posteriores ─────────────
alter table public.spots add column if not exists state text not null default 'libre';
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'spots_state_check') then
    alter table public.spots add constraint spots_state_check check (state in ('libre','permiso','club'));
  end if;
end $$;

-- ───────────── Camisetas: vídeo del mes y sorteo mensual (solo admin) ─────────────
-- Los 3 vídeos más votados de un mes (por defecto, el mes anterior)
create or replace function public.admin_video_of_month(m date default (date_trunc('month', now()) - interval '1 month')::date)
returns table (video_id bigint, title text, username text, email text, votes bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Solo administradores'; end if;
  return query
    select v.id, v.title, p.username, u.email::text, count(vv.*) as votes
    from public.videos v join public.profiles p on p.id = v.user_id join auth.users u on u.id = v.user_id
    join public.video_votes vv on vv.video_id = v.id and vv.created_at >= m and vv.created_at < (m + interval '1 month')
    where v.status = 'publicado' and not p.banned
    group by v.id, p.username, u.email order by votes desc, v.published_at limit 3;
end $$;
-- Sorteo: n pilotos al azar entre los que publicaron algo ese mes (una papeleta por aportación publicada)
create or replace function public.admin_monthly_draw(n int default 5, m date default (date_trunc('month', now()) - interval '1 month')::date)
returns table (username text, email text, tickets bigint)
language plpgsql volatile security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Solo administradores'; end if;
  return query
    with t as (
      select user_id from public.videos where status = 'publicado' and created_at >= m and created_at < m + interval '1 month'
      union all select user_id from public.spots where status = 'publicado' and created_at >= m and created_at < m + interval '1 month'
      union all select user_id from public.events where status = 'publicado' and created_at >= m and created_at < m + interval '1 month'
      union all select user_id from public.listings where status in ('publicado','vendido') and created_at >= m and created_at < m + interval '1 month'
      union all select user_id from public.posts where status = 'publicado' and created_at >= m and created_at < m + interval '1 month'
    ), c as (select user_id, count(*) as k from t group by user_id)
    select p.username, u.email::text, c.k
    from c join public.profiles p on p.id = c.user_id join auth.users u on u.id = c.user_id
    where not p.banned
    order by -ln(random()) / c.k   -- sorteo ponderado: más aportaciones, más papeletas
    limit n;
end $$;
grant execute on function public.admin_video_of_month(date), public.admin_monthly_draw(int, date) to authenticated;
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

-- Vídeo corto de presentación en el perfil de piloto (enlace de YouTube/Shorts o Vimeo)
alter table public.profiles add column if not exists intro_video text;
alter table public.profiles drop constraint if exists profiles_intro_video_chk;
alter table public.profiles add constraint profiles_intro_video_chk check (
  intro_video is null or (char_length(intro_video) <= 200 and intro_video ~* '^https://(www\.|m\.)?(youtube\.com|youtu\.be|vimeo\.com)/')
);

-- Noticias propias de RadarFPV (las escribe el administrador desde el panel)
create table if not exists public.news (
  id bigint generated always as identity primary key,
  slug text unique not null check (slug ~ '^[a-z0-9-]{3,90}$'),
  title text not null check (char_length(title) between 5 and 160),
  summary text check (char_length(summary) <= 300),
  body text not null check (char_length(body) between 20 and 20000),
  image_url text check (image_url is null or image_url ~ '^https://'),
  tag text not null default 'Drones' check (tag in ('Drones','FPV','Normativa','Lanzamientos','DJI','RadarFPV')),
  user_id uuid default auth.uid() references public.profiles(id) on delete set null,
  published_at timestamptz not null default now(),
  updated_at timestamptz
);
alter table public.news enable row level security;
drop policy if exists n_sel on public.news; create policy n_sel on public.news for select using (true);
drop policy if exists n_ins on public.news; create policy n_ins on public.news for insert with check (public.is_admin());
drop policy if exists n_upd on public.news; create policy n_upd on public.news for update using (public.is_admin());
drop policy if exists n_del on public.news; create policy n_del on public.news for delete using (public.is_admin());
grant select on public.news to anon, authenticated;
grant insert, update, delete on public.news to authenticated;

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

-- Favoritos de cada piloto (ofertas, comparador y segunda mano)
create table if not exists public.favorites (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  key text not null check (char_length(key) <= 600),
  kind text not null check (kind in ('oferta','comparador','segunda-mano')),
  title text not null check (char_length(title) <= 200),
  price numeric(10,2),
  url text check (char_length(url) <= 600),
  image text check (char_length(image) <= 600),
  store text check (char_length(store) <= 120),
  created_at timestamptz not null default now(),
  unique (user_id, key)
);
alter table public.favorites enable row level security;
drop policy if exists fav_sel on public.favorites; create policy fav_sel on public.favorites for select using (user_id = auth.uid());
drop policy if exists fav_ins on public.favorites; create policy fav_ins on public.favorites for insert with check (user_id = auth.uid());
drop policy if exists fav_del on public.favorites; create policy fav_del on public.favorites for delete using (user_id = auth.uid());
grant select, insert, delete on public.favorites to authenticated;

-- Vídeos de otros creadores (enlaces de YouTube/Vimeo) que comparten los pilotos.
-- Van aparte de los vídeos propios: no dan mAh ni cuentan para camisetas ni para el vídeo del mes.
create table if not exists public.shared_videos (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 3 and 120),
  kind text not null default 'Freestyle',
  creator text check (char_length(creator) <= 80),
  url text not null,
  status text not null default 'pendiente' check (status in ('publicado','pendiente','rechazado','oculto')),
  created_at timestamptz not null default now()
);
create or replace function public.shared_videos_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.user_id := auth.uid();
  perform public.check_rate('shared_videos', new.user_id, 5);
  if new.url !~* '^https://(www\.|m\.)?(youtube\.com/(watch\?v=|shorts/)|youtu\.be/|vimeo\.com/)' then
    raise exception 'El enlace debe ser de YouTube o Vimeo';
  end if;
  new.status := case when public.has_blocked_word(new.title || ' ' || coalesce(new.creator,'')) then 'pendiente' else 'publicado' end;
  return new;
end $$;
drop trigger if exists shared_videos_bi on public.shared_videos;
create trigger shared_videos_bi before insert on public.shared_videos for each row execute function public.shared_videos_before_insert();
alter table public.shared_videos enable row level security;
drop policy if exists sv_sel on public.shared_videos; create policy sv_sel on public.shared_videos for select using (status = 'publicado' or user_id = auth.uid() or public.is_admin());
drop policy if exists sv_ins on public.shared_videos; create policy sv_ins on public.shared_videos for insert with check (auth.uid() is not null);
drop policy if exists sv_del on public.shared_videos; create policy sv_del on public.shared_videos for delete using (user_id = auth.uid() or public.is_admin());
grant select on public.shared_videos to anon, authenticated;
grant insert, delete on public.shared_videos to authenticated;

-- Moderación y denuncias también para estos vídeos
alter table public.reports drop constraint if exists reports_item_type_check;
alter table public.reports add constraint reports_item_type_check check (item_type in ('videos','spots','listings','events','posts','shared_videos'));
create or replace function public.admin_set_status(tbl text, item bigint, new_status text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Solo administradores'; end if;
  if tbl not in ('videos','spots','listings','events','posts','shared_videos') then raise exception 'Tabla no válida'; end if;
  execute format('update public.%I set status = $1 where id = $2', tbl) using new_status, item;
end $$;

-- ───────────── Chollos de la comunidad ─────────────
-- Chollos que suben los usuarios registrados.
-- Entran como 'pendiente' y el administrador los aprueba desde el panel; al publicarse dan 20 mAh.
-- Los demás pilotos pueden darles 🔥 (un voto por persona) y avisar de que se ha agotado.
create table if not exists public.user_deals (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 5 and 140),
  url text not null check (char_length(url) <= 1000),
  price numeric(10,2) not null check (price > 0 and price < 20000),
  was numeric(10,2) check (was is null or was > price),
  store text check (char_length(store) <= 60),
  section text not null default 'fpv' check (section in ('fpv','comercial','juguete')),
  code text check (char_length(code) <= 40),
  note text check (char_length(note) <= 300),
  votes int not null default 0,
  status text not null default 'pendiente' check (status in ('publicado','pendiente','rechazado','oculto','agotado')),
  created_at timestamptz not null default now(),
  published_at timestamptz
);
create index if not exists user_deals_pub on public.user_deals (status, published_at desc);

create or replace function public.user_deals_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.user_id := auth.uid();
  perform public.check_rate('user_deals', new.user_id, 5);
  if new.url !~* '^https://[a-z0-9.-]+\.[a-z]{2,}(/|$)' then raise exception 'El enlace debe empezar por https://'; end if;
  if new.url ~* '^https://([a-z0-9-]+\.)?(bit\.ly|tinyurl\.com|t\.co|goo\.gl|cutt\.ly|is\.gd|s\.click\.aliexpress\.com|amzn\.to)/' then
    raise exception 'Pega el enlace directo de la tienda, sin acortadores';
  end if;
  new.status := 'pendiente'; new.votes := 0; new.published_at := null;
  return new;
end $$;
drop trigger if exists user_deals_bi on public.user_deals;
create trigger user_deals_bi before insert on public.user_deals for each row execute function public.user_deals_before_insert();

-- Fecha de publicación (para que caduquen a los 30 días)
create or replace function public.user_deals_before_update() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.status = 'publicado' and old.status <> 'publicado' then new.published_at := now(); end if;
  return new;
end $$;
drop trigger if exists user_deals_bu on public.user_deals;
create trigger user_deals_bu before update of status on public.user_deals for each row execute function public.user_deals_before_update();

-- mAh al publicar: 20 por chollo aprobado
create or replace function public.award_on_publish() returns trigger
language plpgsql security definer set search_path = public as $$
declare pts int := case TG_TABLE_NAME when 'videos' then 50 when 'events' then 30 when 'user_deals' then 20 when 'posts' then 5 else 0 end;
begin
  if pts > 0 and new.status = 'publicado' and (TG_OP = 'INSERT' or old.status not in ('publicado','agotado')) then
    perform public.add_points(new.user_id, pts);
    if TG_TABLE_NAME = 'videos' and TG_OP = 'UPDATE' then
      update public.videos set published_at = now() where id = new.id and published_at is null;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists user_deals_pts on public.user_deals;
create trigger user_deals_pts after update of status on public.user_deals for each row execute function public.award_on_publish();

alter table public.user_deals enable row level security;
drop policy if exists ud_sel on public.user_deals; create policy ud_sel on public.user_deals for select using (status in ('publicado','agotado') or user_id = auth.uid() or public.is_admin());
drop policy if exists ud_ins on public.user_deals; create policy ud_ins on public.user_deals for insert with check (auth.uid() is not null);
drop policy if exists ud_del on public.user_deals; create policy ud_del on public.user_deals for delete using (user_id = auth.uid() or public.is_admin());
grant select on public.user_deals to anon, authenticated;
grant insert, delete on public.user_deals to authenticated;

-- Votos 🔥 (uno por piloto y chollo; no se puede votar el propio)
create table if not exists public.deal_votes (
  deal_id bigint not null references public.user_deals(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (deal_id, user_id)
);
alter table public.deal_votes enable row level security;
drop policy if exists dv_sel on public.deal_votes; create policy dv_sel on public.deal_votes for select using (user_id = auth.uid());
drop policy if exists dv_ins on public.deal_votes; create policy dv_ins on public.deal_votes for insert to authenticated with check (
  user_id = auth.uid() and not (select banned from public.profiles where id = auth.uid())
  and exists (select 1 from public.user_deals d where d.id = deal_id and d.status = 'publicado' and d.user_id <> auth.uid()));
drop policy if exists dv_del on public.deal_votes; create policy dv_del on public.deal_votes for delete using (user_id = auth.uid());
grant select, insert, delete on public.deal_votes to authenticated;
create or replace function public.deal_votes_count() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.user_deals set votes = (select count(*) from public.deal_votes where deal_id = coalesce(new.deal_id, old.deal_id))
    where id = coalesce(new.deal_id, old.deal_id);
  return null;
end $$;
drop trigger if exists deal_votes_cnt on public.deal_votes;
create trigger deal_votes_cnt after insert or delete on public.deal_votes for each row execute function public.deal_votes_count();

-- El autor (o el admin) puede marcarlo como agotado
create or replace function public.deal_sold_out(item bigint) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.user_deals set status = 'agotado'
   where id = item and status = 'publicado' and (user_id = auth.uid() or public.is_admin());
  if not found then raise exception 'Solo quien lo subió puede marcarlo como agotado'; end if;
end $$;
grant execute on function public.deal_sold_out(bigint) to authenticated;

-- Moderación y denuncias
alter table public.reports drop constraint if exists reports_item_type_check;
alter table public.reports add constraint reports_item_type_check check (item_type in ('videos','spots','listings','events','posts','shared_videos','user_deals'));
create or replace function public.admin_set_status(tbl text, item bigint, new_status text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Solo administradores'; end if;
  if tbl not in ('videos','spots','listings','events','posts','shared_videos','user_deals') then raise exception 'Tabla no válida'; end if;
  execute format('update public.%I set status = $1 where id = $2', tbl) using new_status, item;
end $$;

-- Avisos al administrador: también chollos pendientes
create or replace function public.notify_counts(since timestamptz) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'videos',   (select count(*) from public.videos   where status = 'pendiente' and created_at > since),
    'spots',    (select count(*) from public.spots    where status = 'pendiente' and created_at > since),
    'anuncios', (select count(*) from public.listings where status = 'pendiente' and created_at > since),
    'eventos',  (select count(*) from public.events   where status = 'pendiente' and created_at > since),
    'posts',    (select count(*) from public.posts    where status = 'pendiente' and created_at > since),
    'chollos',  (select count(*) from public.user_deals where status = 'pendiente' and created_at > since),
    'denuncias',(select count(*) from public.reports  where created_at > since),
    'miembros', (select count(*) from public.profiles where created_at > since),
    'camisetas',(select count(*) from public.shirt_winners where created_at > since)
  )
$$;
revoke all on function public.notify_counts(timestamptz) from public;
grant execute on function public.notify_counts(timestamptz) to anon, authenticated;

-- ───────────── Chats de la comunidad ─────────────
-- Chats de la comunidad: Europa, España y cada comunidad autónoma (más adelante, otros países).
-- Leer es libre; escribir, solo con cuenta. Los mensajes con palabras bloqueadas no se publican.
create table if not exists public.chat_messages (
  id bigint generated always as identity primary key,
  room text not null check (room in ('europa','espana','andalucia','aragon','asturias','baleares','canarias','cantabria','castilla-la-mancha','castilla-y-leon','cataluna','ceuta','extremadura','galicia','la-rioja','madrid','melilla','murcia','navarra','pais-vasco','valencia')),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  status text not null default 'publicado' check (status in ('publicado','pendiente','rechazado','oculto')),
  created_at timestamptz not null default now()
);
create index if not exists chat_room_time on public.chat_messages (room, created_at desc);

create or replace function public.chat_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare m int; d int;
begin
  new.user_id := auth.uid();
  if (select banned from public.profiles where id = new.user_id) then raise exception 'Cuenta bloqueada'; end if;
  select count(*) filter (where created_at > now() - interval '1 minute'), count(*) into m, d
    from public.chat_messages where user_id = new.user_id and created_at > now() - interval '1 day';
  if m >= 8 then raise exception 'Vas muy rápido: espera un momento antes de escribir otra vez'; end if;
  if d >= 300 then raise exception 'Has llegado al límite de mensajes de hoy'; end if;
  new.body := btrim(new.body);
  new.status := case when public.has_blocked_word(new.body) then 'pendiente' else 'publicado' end;
  return new;
end $$;
drop trigger if exists chat_bi on public.chat_messages;
create trigger chat_bi before insert on public.chat_messages for each row execute function public.chat_before_insert();

alter table public.chat_messages enable row level security;
drop policy if exists chat_sel on public.chat_messages; create policy chat_sel on public.chat_messages for select using (status = 'publicado' or user_id = auth.uid() or public.is_admin());
drop policy if exists chat_ins on public.chat_messages; create policy chat_ins on public.chat_messages for insert to authenticated with check (auth.uid() is not null);
drop policy if exists chat_del on public.chat_messages; create policy chat_del on public.chat_messages for delete using (user_id = auth.uid() or public.is_admin());
grant select on public.chat_messages to anon, authenticated;
grant insert, delete on public.chat_messages to authenticated;

-- Mensajes en directo
do $$ begin
  alter publication supabase_realtime add table public.chat_messages;
exception when duplicate_object then null; when undefined_object then null; end $$;

-- Denuncias y moderación
alter table public.reports drop constraint if exists reports_item_type_check;
alter table public.reports add constraint reports_item_type_check check (item_type in ('videos','spots','listings','events','posts','shared_videos','user_deals','chat_messages'));
create or replace function public.admin_set_status(tbl text, item bigint, new_status text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Solo administradores'; end if;
  if tbl not in ('videos','spots','listings','events','posts','shared_videos','user_deals','chat_messages') then raise exception 'Tabla no válida'; end if;
  execute format('update public.%I set status = $1 where id = $2', tbl) using new_status, item;
end $$;


-- ───────────── Camisetas por méritos (sin sorteo) ─────────────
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

-- ───────────── Aviso al retirar contenido (DSA) ─────────────
-- Reglamento de Servicios Digitales: si se retira un contenido, se avisa a quien lo publicó con el motivo y cómo reclamar.
create or replace function public.admin_set_status(tbl text, item bigint, new_status text) returns void
language plpgsql security definer set search_path = public as $$
declare owner uuid; old_status text; adm uuid := auth.uid();
  label text := case tbl when 'videos' then 'tu vídeo' when 'shared_videos' then 'el vídeo que compartiste' when 'spots' then 'tu spot'
    when 'listings' then 'tu anuncio de segunda mano' when 'events' then 'tu evento' when 'posts' then 'tu publicación'
    when 'user_deals' then 'tu chollo' when 'chat_messages' then 'tu mensaje del chat' else 'tu contenido' end;
begin
  if not public.is_admin() then raise exception 'Solo administradores'; end if;
  if tbl not in ('videos','spots','listings','events','posts','shared_videos','user_deals','chat_messages') then raise exception 'Tabla no válida'; end if;
  execute format('select user_id, status from public.%I where id = $1', tbl) into owner, old_status using item;
  execute format('update public.%I set status = $1 where id = $2', tbl) using new_status, item;
  if owner is not null and owner <> adm and new_status in ('oculto','rechazado') and coalesce(old_status,'') <> new_status then
    begin
      insert into public.messages (from_user, to_user, body) values (adm, owner,
      'Hola. Hemos retirado ' || label || ' de RadarFPV porque no cumple las normas de la web (aviso legal: https://radarfpv.com/aviso-legal/), por ejemplo por contenido ofensivo, engañoso, que no es tuyo, publicidad no autorizada o vuelos fuera de la normativa. Si crees que es un error, responde a este mensaje y lo revisamos.');
    exception when others then null; -- el aviso nunca impide moderar
    end;
  end if;
end $$;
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
