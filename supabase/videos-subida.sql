-- Subidas directas de vídeo (Cloudflare R2): la URL tiene que ser del Worker de RadarFPV y de la carpeta del propio usuario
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
