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
