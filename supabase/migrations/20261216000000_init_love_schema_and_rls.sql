-- Applied to Supabase project: love (saqvuapujqryafyjitpb)
-- Access model: Public read (anon + authenticated), write restricted to whitelisted couple_members

create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table public.couple_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  created_at timestamptz not null default now()
);

alter table public.couple_members enable row level security;

create policy "couple_members_select_own"
  on public.couple_members
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create table public.timeline_events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  date date not null,
  location text,
  summary text,
  tags text[] not null default '{}',
  cover_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_timeline_events_date
  on public.timeline_events (date desc, created_at desc);

create trigger trg_timeline_events_updated_at
  before update on public.timeline_events
  for each row execute function public.set_updated_at();

alter table public.timeline_events enable row level security;

create policy "timeline_events_public_read"
  on public.timeline_events for select to anon, authenticated using (true);
create policy "timeline_events_couple_insert"
  on public.timeline_events for insert to authenticated
  with check (exists (select 1 from public.couple_members cm where cm.user_id = (select auth.uid())));
create policy "timeline_events_couple_update"
  on public.timeline_events for update to authenticated
  using (exists (select 1 from public.couple_members cm where cm.user_id = (select auth.uid())))
  with check (exists (select 1 from public.couple_members cm where cm.user_id = (select auth.uid())));
create policy "timeline_events_couple_delete"
  on public.timeline_events for delete to authenticated
  using (exists (select 1 from public.couple_members cm where cm.user_id = (select auth.uid())));

create table public.diary_entries (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  content text not null,
  date date not null,
  author text,
  mood text,
  tags text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_diary_entries_date
  on public.diary_entries (date desc, created_at desc);

create trigger trg_diary_entries_updated_at
  before update on public.diary_entries
  for each row execute function public.set_updated_at();

alter table public.diary_entries enable row level security;

create policy "diary_entries_public_read"
  on public.diary_entries for select to anon, authenticated using (true);
create policy "diary_entries_couple_insert"
  on public.diary_entries for insert to authenticated
  with check (exists (select 1 from public.couple_members cm where cm.user_id = (select auth.uid())));
create policy "diary_entries_couple_update"
  on public.diary_entries for update to authenticated
  using (exists (select 1 from public.couple_members cm where cm.user_id = (select auth.uid())))
  with check (exists (select 1 from public.couple_members cm where cm.user_id = (select auth.uid())));
create policy "diary_entries_couple_delete"
  on public.diary_entries for delete to authenticated
  using (exists (select 1 from public.couple_members cm where cm.user_id = (select auth.uid())));

create table public.photos (
  id uuid primary key default gen_random_uuid(),
  url text not null,
  storage_path text,
  caption text,
  taken_at date,
  location text,
  album text,
  created_at timestamptz not null default now()
);

create index idx_photos_taken_at
  on public.photos (taken_at desc nulls last, created_at desc);
create index idx_photos_album
  on public.photos (album) where album is not null;

alter table public.photos enable row level security;

create policy "photos_public_read"
  on public.photos for select to anon, authenticated using (true);
create policy "photos_couple_insert"
  on public.photos for insert to authenticated
  with check (exists (select 1 from public.couple_members cm where cm.user_id = (select auth.uid())));
create policy "photos_couple_update"
  on public.photos for update to authenticated
  using (exists (select 1 from public.couple_members cm where cm.user_id = (select auth.uid())))
  with check (exists (select 1 from public.couple_members cm where cm.user_id = (select auth.uid())));
create policy "photos_couple_delete"
  on public.photos for delete to authenticated
  using (exists (select 1 from public.couple_members cm where cm.user_id = (select auth.uid())));

create table public.anniversaries (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  date date not null,
  recurring boolean not null default true,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_anniversaries_date
  on public.anniversaries (date asc);

create trigger trg_anniversaries_updated_at
  before update on public.anniversaries
  for each row execute function public.set_updated_at();

alter table public.anniversaries enable row level security;

create policy "anniversaries_public_read"
  on public.anniversaries for select to anon, authenticated using (true);
create policy "anniversaries_couple_insert"
  on public.anniversaries for insert to authenticated
  with check (exists (select 1 from public.couple_members cm where cm.user_id = (select auth.uid())));
create policy "anniversaries_couple_update"
  on public.anniversaries for update to authenticated
  using (exists (select 1 from public.couple_members cm where cm.user_id = (select auth.uid())))
  with check (exists (select 1 from public.couple_members cm where cm.user_id = (select auth.uid())));
create policy "anniversaries_couple_delete"
  on public.anniversaries for delete to authenticated
  using (exists (select 1 from public.couple_members cm where cm.user_id = (select auth.uid())));

create table public.wishlist_items (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  completed boolean not null default false,
  completed_at timestamptz,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_wishlist_items_completed_created
  on public.wishlist_items (completed asc, created_at desc);

create trigger trg_wishlist_items_updated_at
  before update on public.wishlist_items
  for each row execute function public.set_updated_at();

alter table public.wishlist_items enable row level security;

create policy "wishlist_items_public_read"
  on public.wishlist_items for select to anon, authenticated using (true);
create policy "wishlist_items_couple_insert"
  on public.wishlist_items for insert to authenticated
  with check (exists (select 1 from public.couple_members cm where cm.user_id = (select auth.uid())));
create policy "wishlist_items_couple_update"
  on public.wishlist_items for update to authenticated
  using (exists (select 1 from public.couple_members cm where cm.user_id = (select auth.uid())))
  with check (exists (select 1 from public.couple_members cm where cm.user_id = (select auth.uid())));
create policy "wishlist_items_couple_delete"
  on public.wishlist_items for delete to authenticated
  using (exists (select 1 from public.couple_members cm where cm.user_id = (select auth.uid())));

grant select on
  public.timeline_events,
  public.diary_entries,
  public.photos,
  public.anniversaries,
  public.wishlist_items
to anon, authenticated;

grant insert, update, delete on
  public.timeline_events,
  public.diary_entries,
  public.photos,
  public.anniversaries,
  public.wishlist_items
to authenticated;

grant select on public.couple_members to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'love-photos',
  'love-photos',
  true,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']
)
on conflict (id) do nothing;

create policy "love_photos_public_read"
  on storage.objects for select to anon, authenticated
  using (bucket_id = 'love-photos');
create policy "love_photos_couple_insert"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'love-photos' and exists (select 1 from public.couple_members cm where cm.user_id = (select auth.uid())));
create policy "love_photos_couple_update"
  on storage.objects for update to authenticated
  using (bucket_id = 'love-photos' and exists (select 1 from public.couple_members cm where cm.user_id = (select auth.uid())))
  with check (bucket_id = 'love-photos' and exists (select 1 from public.couple_members cm where cm.user_id = (select auth.uid())));
create policy "love_photos_couple_delete"
  on storage.objects for delete to authenticated
  using (bucket_id = 'love-photos' and exists (select 1 from public.couple_members cm where cm.user_id = (select auth.uid())));
