-- Vídeo corto de presentación en el perfil de piloto (enlace de YouTube/Shorts o Vimeo)
alter table public.profiles add column if not exists intro_video text;
alter table public.profiles drop constraint if exists profiles_intro_video_chk;
alter table public.profiles add constraint profiles_intro_video_chk check (
  intro_video is null or (char_length(intro_video) <= 200 and intro_video ~* '^https://(www\.|m\.)?(youtube\.com|youtu\.be|vimeo\.com)/')
);
