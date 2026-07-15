-- Basic moderation: report a post, block a user.

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  reason text,
  created_at timestamptz not null default now(),
  constraint one_report_per_user_per_post unique (post_id, reporter_id)
);

alter table public.reports enable row level security;

create policy "users can report posts they can see"
  on public.reports for insert
  to authenticated
  with check (
    auth.uid() = reporter_id
    and exists (
      select 1 from public.posts p
      where p.id = post_id
        and (p.user_id = auth.uid() or public.are_friends(auth.uid(), p.user_id))
    )
  );

create policy "users can see their own reports"
  on public.reports for select
  to authenticated
  using (auth.uid() = reporter_id);

create table public.blocks (
  id uuid primary key default gen_random_uuid(),
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint no_self_block check (blocker_id <> blocked_id),
  constraint one_block_per_pair unique (blocker_id, blocked_id)
);

alter table public.blocks enable row level security;

create policy "users manage their own blocks"
  on public.blocks for select
  to authenticated
  using (auth.uid() = blocker_id);

create policy "users can block others"
  on public.blocks for insert
  to authenticated
  with check (auth.uid() = blocker_id);

create policy "users can unblock"
  on public.blocks for delete
  to authenticated
  using (auth.uid() = blocker_id);

-- Blocking also hides the blocked user's posts and reactions: tighten the
-- posts SELECT policy so a block in either direction breaks visibility.
create function public.is_blocked(a uuid, b uuid)
returns boolean
language sql
security definer set search_path = public
stable
as $$
  select exists (
    select 1 from public.blocks
    where (blocker_id = a and blocked_id = b)
       or (blocker_id = b and blocked_id = a)
  );
$$;

drop policy "posts are visible to the author and their friends" on public.posts;

create policy "posts are visible to the author and their friends"
  on public.posts for select
  to authenticated
  using (
    auth.uid() = user_id
    or (public.are_friends(auth.uid(), user_id) and not public.is_blocked(auth.uid(), user_id))
  );
