-- StudyReal MVP schema
-- Run via `supabase db push` or the SQL editor in the Supabase dashboard.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- profiles (1:1 with auth.users)
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text unique not null,
  display_name text,
  avatar_url text,
  streak_count integer not null default 0,
  last_post_date date,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles are readable by any authenticated user"
  on public.profiles for select
  to authenticated
  using (true);

create policy "users can insert their own profile"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = id);

create policy "users can update their own profile"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Auto-create a profile row whenever a new auth user signs up.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, username, display_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'username', split_part(new.email, '@', 1) || '_' || substr(new.id::text, 1, 4)),
    new.raw_user_meta_data ->> 'display_name'
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ---------------------------------------------------------------------------
-- friendships
-- ---------------------------------------------------------------------------
create table public.friendships (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles (id) on delete cascade,
  addressee_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  constraint no_self_friendship check (requester_id <> addressee_id),
  constraint unique_pair unique (requester_id, addressee_id)
);

alter table public.friendships enable row level security;

create policy "users see friendships they're part of"
  on public.friendships for select
  to authenticated
  using (auth.uid() = requester_id or auth.uid() = addressee_id);

create policy "users can send friend requests"
  on public.friendships for insert
  to authenticated
  with check (auth.uid() = requester_id);

create policy "addressee or requester can update a friendship"
  on public.friendships for update
  to authenticated
  using (auth.uid() = requester_id or auth.uid() = addressee_id)
  with check (auth.uid() = requester_id or auth.uid() = addressee_id);

create policy "either side can delete a friendship"
  on public.friendships for delete
  to authenticated
  using (auth.uid() = requester_id or auth.uid() = addressee_id);

-- Helper used by posts/reactions RLS policies below.
create function public.are_friends(a uuid, b uuid)
returns boolean
language sql
security definer set search_path = public
stable
as $$
  select exists (
    select 1 from public.friendships f
    where f.status = 'accepted'
      and ((f.requester_id = a and f.addressee_id = b)
        or (f.requester_id = b and f.addressee_id = a))
  );
$$;

-- ---------------------------------------------------------------------------
-- posts
-- ---------------------------------------------------------------------------
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  video_url text not null,
  thumbnail_url text,
  caption text,
  subject_tag text,
  duration_seconds integer,
  playback_rate numeric not null default 8,
  posted_at timestamptz not null default now()
);

create index posts_user_id_posted_at_idx on public.posts (user_id, posted_at desc);

alter table public.posts enable row level security;

create policy "posts are visible to the author and their friends"
  on public.posts for select
  to authenticated
  using (auth.uid() = user_id or public.are_friends(auth.uid(), user_id));

create policy "users can create their own posts"
  on public.posts for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "users can update their own posts"
  on public.posts for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "users can delete their own posts"
  on public.posts for delete
  to authenticated
  using (auth.uid() = user_id);

-- Streak bookkeeping: bump streak_count the first time a user posts on a
-- given UTC calendar day; reset to 1 if they missed a day.
create function public.update_streak_on_post()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  post_date date := (new.posted_at at time zone 'utc')::date;
  prev_date date;
begin
  select last_post_date into prev_date from public.profiles where id = new.user_id;

  if prev_date is not null and prev_date = post_date then
    -- already posted today, streak unchanged
    return new;
  elsif prev_date is not null and prev_date = post_date - interval '1 day' then
    update public.profiles
      set streak_count = streak_count + 1, last_post_date = post_date
      where id = new.user_id;
  else
    update public.profiles
      set streak_count = 1, last_post_date = post_date
      where id = new.user_id;
  end if;

  return new;
end;
$$;

create trigger on_post_created_update_streak
  after insert on public.posts
  for each row execute procedure public.update_streak_on_post();

-- ---------------------------------------------------------------------------
-- reactions
-- ---------------------------------------------------------------------------
create table public.reactions (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  reactor_id uuid not null references public.profiles (id) on delete cascade,
  reaction_image_url text not null,
  emoji text,
  created_at timestamptz not null default now(),
  constraint one_reaction_per_user_per_post unique (post_id, reactor_id)
);

alter table public.reactions enable row level security;

create policy "reactions are visible to anyone who can see the post"
  on public.reactions for select
  to authenticated
  using (
    exists (
      select 1 from public.posts p
      where p.id = post_id
        and (p.user_id = auth.uid() or public.are_friends(auth.uid(), p.user_id))
    )
  );

create policy "users can react to posts they can see"
  on public.reactions for insert
  to authenticated
  with check (
    auth.uid() = reactor_id
    and exists (
      select 1 from public.posts p
      where p.id = post_id
        and (p.user_id = auth.uid() or public.are_friends(auth.uid(), p.user_id))
    )
  );

create policy "users can delete their own reactions"
  on public.reactions for delete
  to authenticated
  using (auth.uid() = reactor_id);

-- ---------------------------------------------------------------------------
-- storage buckets (timelapse videos, thumbnails, reaction selfies)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('posts', 'posts', true)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('reactions', 'reactions', true)
on conflict (id) do nothing;

create policy "authenticated users can upload their own post media"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'posts' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "anyone can view post media"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'posts');

create policy "authenticated users can upload their own reaction media"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'reactions' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "anyone can view reaction media"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'reactions');
