-- Applied to Supabase project: love (saqvuapujqryafyjitpb)
-- Two-player private chat messages (authenticated couple_members only)

create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  sender_slot text not null check (sender_slot in ('p1', 'p2')),
  sender_name text not null check (char_length(trim(sender_name)) between 1 and 40),
  content text not null check (char_length(trim(content)) between 1 and 500),
  created_at timestamptz not null default now()
);

create index if not exists idx_chat_messages_created_at
  on public.chat_messages (created_at desc);

alter table public.chat_messages enable row level security;

create policy "chat_messages_couple_read"
  on public.chat_messages
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.couple_members cm
      where cm.user_id = (select auth.uid())
    )
  );

create policy "chat_messages_couple_insert"
  on public.chat_messages
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.couple_members cm
      where cm.user_id = (select auth.uid())
        and cm.character_slot = chat_messages.sender_slot
    )
  );

create policy "chat_messages_couple_delete"
  on public.chat_messages
  for delete
  to authenticated
  using (
    exists (
      select 1
      from public.couple_members cm
      where cm.user_id = (select auth.uid())
        and cm.character_slot = chat_messages.sender_slot
    )
  );

grant select, insert, delete on public.chat_messages to authenticated;
