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
