-- Applied to Supabase project: love (saqvuapujqryafyjitpb)
-- Extend couple_members with character_slot & pixel avatar_config, plus public character_profiles mirror (no user_id exposed)

alter table public.couple_members
  add column if not exists character_slot text not null default 'p1' check (character_slot in ('p1', 'p2')),
  add column if not exists avatar_config jsonb not null default '{}'::jsonb,
  add column if not exists updated_at timestamptz not null default now();

create unique index if not exists idx_couple_members_slot
  on public.couple_members (character_slot);

create or replace function public.protect_couple_member_immutable_cols()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.user_id <> old.user_id or new.character_slot <> old.character_slot then
    raise exception 'Cannot modify user_id or character_slot';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_couple_members_protect_cols on public.couple_members;
create trigger trg_couple_members_protect_cols
  before update on public.couple_members
  for each row execute function public.protect_couple_member_immutable_cols();

drop trigger if exists trg_couple_members_updated_at on public.couple_members;
create trigger trg_couple_members_updated_at
  before update on public.couple_members
  for each row execute function public.set_updated_at();

drop policy if exists "couple_members_update_own" on public.couple_members;
create policy "couple_members_update_own"
  on public.couple_members
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

grant update (display_name, avatar_config) on public.couple_members to authenticated;

create table if not exists public.character_profiles (
  character_slot text primary key check (character_slot in ('p1', 'p2')),
  display_name text not null,
  avatar_config jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.character_profiles enable row level security;

drop policy if exists "character_profiles_public_read" on public.character_profiles;
create policy "character_profiles_public_read"
  on public.character_profiles
  for select
  to anon, authenticated
  using (true);

drop policy if exists "character_profiles_owner_update" on public.character_profiles;
create policy "character_profiles_owner_update"
  on public.character_profiles
  for update
  to authenticated
  using (
    exists (
      select 1
      from public.couple_members cm
      where cm.user_id = (select auth.uid())
        and cm.character_slot = character_profiles.character_slot
    )
  )
  with check (
    exists (
      select 1
      from public.couple_members cm
      where cm.user_id = (select auth.uid())
        and cm.character_slot = character_profiles.character_slot
    )
  );

grant select on public.character_profiles to anon, authenticated;
grant update (display_name, avatar_config, updated_at) on public.character_profiles to authenticated;

create or replace function public.sync_character_profile_from_member()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.character_profiles (character_slot, display_name, avatar_config, updated_at)
    values (new.character_slot, new.display_name, new.avatar_config, now())
    on conflict (character_slot) do update
      set display_name = excluded.display_name,
          avatar_config = excluded.avatar_config,
          updated_at = now();
  elsif tg_op = 'UPDATE' then
    update public.character_profiles
      set display_name = new.display_name,
          avatar_config = new.avatar_config,
          updated_at = now()
      where character_slot = new.character_slot;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_couple_members_sync_profile on public.couple_members;
create trigger trg_couple_members_sync_profile
  after insert or update on public.couple_members
  for each row execute function public.sync_character_profile_from_member();

insert into public.character_profiles (character_slot, display_name, avatar_config)
values
  ('p1', '阿伟', '{"body":"male","hairStyle":0,"hairColor":"#3a261c","shirtId":4,"pantsColor":"#35568c"}'::jsonb),
  ('p2', 'TA', '{"body":"female","hairStyle":1,"hairColor":"#8e4526","shirtId":2,"pantsColor":"#3e6bb0"}'::jsonb)
on conflict (character_slot) do nothing;
