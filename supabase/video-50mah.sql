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

-- Los vídeos ya publicados cobraban 10: se les suman los 40 que faltan (solo una vez)
create table if not exists public._mig_done (k text primary key);
do $$ begin
  if not exists (select 1 from public._mig_done where k='video50') then
    update public.profiles p set points = points + 40 * v.n
      from (select user_id, count(*) n from public.videos where status='publicado' group by user_id) v
      where v.user_id = p.id;
    insert into public._mig_done values ('video50');
  end if;
end $$;
alter table public._mig_done enable row level security;
