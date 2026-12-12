-- Together Booth: Complete Supabase PostgreSQL + Storage Schema with Strict Row-Level Security
-- Run this migration in your Supabase SQL Editor or via `supabase db push`.

create extension if not exists "pgcrypto";

-- 1. Profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  display_name text not null default '',
  city text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- 2. Private Photobooth Rooms
create table if not exists public.rooms (
  id text primary key,
  invite_token_hash text not null,
  passcode_hash text,
  surprise_mode boolean not null default false,
  teaser_note text not null default '',
  host_user_id uuid references auth.users (id) on delete set null,
  host_participant_id text,
  guest_participant_id text,
  booth_state jsonb not null default '{}'::jsonb,
  status text not null default 'waiting',
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

alter table public.rooms add column if not exists host_participant_id text;
alter table public.rooms add column if not exists guest_participant_id text;
alter table public.rooms add column if not exists booth_state jsonb not null default '{}'::jsonb;

alter table public.rooms enable row level security;

-- 3. Authorized Room Participants (max 2 per room)
create table if not exists public.room_members (
  id uuid primary key default gen_random_uuid(),
  room_id text not null references public.rooms (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('host', 'guest')),
  display_name text not null,
  city text not null default '',
  joined_at timestamptz not null default now(),
  unique (room_id, user_id)
);

alter table public.room_members enable row level security;

-- 4. Couple Memories (Photo Strips + Individual Frames)
create table if not exists public.memories (
  id uuid primary key default gen_random_uuid(),
  room_id text not null,
  owner_user_id uuid not null references auth.users (id) on delete cascade,
  partner_user_id uuid references auth.users (id) on delete set null,
  couple_names text not null,
  location_label text not null default '',
  caption text not null default '',
  custom_message text not null default '',
  template_id text not null,
  layout text not null check (layout in ('portrait', 'landscape')),
  strip_path text not null,
  frame_paths jsonb not null default '[]'::jsonb,
  is_favorite boolean not null default false,
  captured_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists idx_memories_owner_created on public.memories (owner_user_id, created_at desc);
create index if not exists idx_memories_partner_created on public.memories (partner_user_id, created_at desc);
create index if not exists idx_memories_room on public.memories (room_id);

alter table public.memories enable row level security;

-- Helper function: verify authenticated user belongs to a room or memory
create or replace function public.is_room_member(target_room_id text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.room_members rm
    where rm.room_id = target_room_id
      and rm.user_id = auth.uid()
  );
$$;

-- Room policies: strictly visible only to verified participants
drop policy if exists "Room members can read their rooms" on public.rooms;
create policy "Room members can read their rooms"
  on public.rooms for select
  using (host_user_id = auth.uid() or public.is_room_member(id));

drop policy if exists "Authenticated users can create rooms" on public.rooms;
create policy "Authenticated users can create rooms"
  on public.rooms for insert
  with check (auth.uid() = host_user_id);

drop policy if exists "Host can update own room" on public.rooms;
create policy "Host can update own room"
  on public.rooms for update
  using (host_user_id = auth.uid());

-- Room member policies
drop policy if exists "Participants can view members in their rooms" on public.room_members;
create policy "Participants can view members in their rooms"
  on public.room_members for select
  using (user_id = auth.uid() or public.is_room_member(room_id));

drop policy if exists "Authenticated user can join as self" on public.room_members;
create policy "Authenticated user can join as self"
  on public.room_members for insert
  with check (auth.uid() = user_id);

-- Memory policies: ONLY owner, partner, or verified room participants can access!
drop policy if exists "Authorized couple members can view memories" on public.memories;
create policy "Authorized couple members can view memories"
  on public.memories for select
  using (
    auth.uid() = owner_user_id
    or auth.uid() = partner_user_id
    or public.is_room_member(room_id)
  );

drop policy if exists "Authenticated user can save memory as owner" on public.memories;
create policy "Authenticated user can save memory as owner"
  on public.memories for insert
  with check (auth.uid() = owner_user_id);

drop policy if exists "Authorized couple members can update captions and favorites" on public.memories;
create policy "Authorized couple members can update captions and favorites"
  on public.memories for update
  using (
    auth.uid() = owner_user_id
    or auth.uid() = partner_user_id
    or public.is_room_member(room_id)
  )
  with check (
    auth.uid() = owner_user_id
    or auth.uid() = partner_user_id
    or public.is_room_member(room_id)
  );

drop policy if exists "Authorized couple members can delete memories" on public.memories;
create policy "Authorized couple members can delete memories"
  on public.memories for delete
  using (
    auth.uid() = owner_user_id
    or auth.uid() = partner_user_id
    or public.is_room_member(room_id)
  );

-- 5. Private Storage Bucket for Photobooth Strips & Frames
insert into storage.buckets (id, name, public)
values ('booth-memories', 'booth-memories', false)
on conflict (id) do update set public = false;

-- Storage RLS: paths are structured as `<owner_user_id>/<memory_id>/<filename>.png`
-- or accessible if the user is owner/partner on a matching memory record.
drop policy if exists "Authorized couple members can read memory images" on storage.objects;
create policy "Authorized couple members can read memory images"
  on storage.objects for select
  using (
    bucket_id = 'booth-memories'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or exists (
        select 1 from public.memories m
        where (m.strip_path = name or m.frame_paths ? name)
          and (m.owner_user_id = auth.uid() or m.partner_user_id = auth.uid() or public.is_room_member(m.room_id))
      )
    )
  );

drop policy if exists "Authenticated users can upload their own memory images" on storage.objects;
create policy "Authenticated users can upload their own memory images"
  on storage.objects for insert
  with check (
    bucket_id = 'booth-memories'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Authorized users can delete their own memory images" on storage.objects;
create policy "Authorized users can delete their own memory images"
  on storage.objects for delete
  using (
    bucket_id = 'booth-memories'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or exists (
        select 1 from public.memories m
        where (m.strip_path = name or m.frame_paths ? name)
          and (m.owner_user_id = auth.uid() or m.partner_user_id = auth.uid())
      )
    )
  );
