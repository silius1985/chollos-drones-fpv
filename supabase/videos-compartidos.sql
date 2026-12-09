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
