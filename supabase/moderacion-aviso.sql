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
