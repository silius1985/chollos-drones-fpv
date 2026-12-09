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

