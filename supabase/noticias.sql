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
