-- Run once in Supabase SQL Editor. One saved workspace per account.
create table if not exists public.saved_plans (
 user_id uuid primary key references auth.users(id) on delete cascade,
 paths jsonb not null check (jsonb_typeof(paths) = 'array' and jsonb_array_length(paths) between 1 and 4),
 updated_at timestamptz not null default now()
);
alter table public.saved_plans enable row level security;
revoke all on public.saved_plans from anon;
grant select, insert, update, delete on public.saved_plans to authenticated;
drop policy if exists "Own plans only" on public.saved_plans;
create policy "Own plans only" on public.saved_plans for all to authenticated
 using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
