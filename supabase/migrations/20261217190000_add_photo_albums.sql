-- Applied to Supabase project: love (saqvuapujqryafyjitpb)
-- Add photo_albums table and link photos.album_id (nullable = root directory)

create table if not exists public.photo_albums (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 40),
  description text check (description is null or char_length(trim(description)) <= 200),
  cover_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists idx_photo_albums_name_unique
  on public.photo_albums (lower(trim(name)));

drop trigger if exists trg_photo_albums_updated_at on public.photo_albums;
create trigger trg_photo_albums_updated_at
  before update on public.photo_albums
  for each row execute function public.set_updated_at();

alter table public.photo_albums enable row level security;

create policy "photo_albums_public_read"
  on public.photo_albums
  for select
  to anon, authenticated
  using (true);

create policy "photo_albums_couple_insert"
  on public.photo_albums
  for insert
  to authenticated
  with check (exists (select 1 from public.couple_members cm where cm.user_id = (select auth.uid())));

create policy "photo_albums_couple_update"
  on public.photo_albums
  for update
  to authenticated
  using (exists (select 1 from public.couple_members cm where cm.user_id = (select auth.uid())))
  with check (exists (select 1 from public.couple_members cm where cm.user_id = (select auth.uid())));

create policy "photo_albums_couple_delete"
  on public.photo_albums
  for delete
  to authenticated
  using (exists (select 1 from public.couple_members cm where cm.user_id = (select auth.uid())));

grant select on public.photo_albums to anon, authenticated;
grant insert, update, delete on public.photo_albums to authenticated;

alter table public.photos
  add column if not exists album_id uuid references public.photo_albums(id) on delete set null;

create index if not exists idx_photos_album_id
  on public.photos (album_id);

insert into public.photo_albums (name)
select distinct trim(album)
from public.photos
where album is not null and char_length(trim(album)) between 1 and 40
on conflict do nothing;

update public.photos p
set album_id = a.id,
    album = a.name
from public.photo_albums a
where p.album_id is null
  and p.album is not null
  and lower(trim(p.album)) = lower(trim(a.name));

create or replace function public.sync_photos_album_name()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.name is distinct from old.name then
    update public.photos
      set album = new.name
      where album_id = new.id;
  elsif tg_op = 'DELETE' then
    update public.photos
      set album = null
      where album_id = old.id;
  end if;
  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_photo_albums_sync_photos on public.photo_albums;
create trigger trg_photo_albums_sync_photos
  before update or delete on public.photo_albums
  for each row execute function public.sync_photos_album_name();
