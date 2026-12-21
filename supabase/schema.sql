-- Personal finance tracker schema. Tables are prefixed with finance_ so they can
-- share a Supabase project with other apps. Every row belongs to one auth user
-- and row level security keeps each user to their own rows.

create table if not exists public.finance_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('income', 'expense', 'saving', 'investment')),
  amount numeric(14, 2) not null check (amount > 0),
  category text not null default 'Other',
  note text,
  occurred_on date not null default current_date,
  created_at timestamptz not null default now()
);

create index if not exists finance_transactions_user_date_idx
  on public.finance_transactions (user_id, occurred_on desc);

create table if not exists public.finance_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  kind text not null check (kind in ('income', 'expense', 'saving', 'investment')),
  -- monthly: target applies to every calendar month (a cap for expenses, a minimum otherwise)
  -- total: a running total since start_date, optionally by a deadline
  period text not null check (period in ('monthly', 'total')),
  category text,
  target numeric(14, 2) not null check (target > 0),
  start_date date not null default current_date,
  deadline date,
  created_at timestamptz not null default now()
);

create index if not exists finance_goals_user_idx on public.finance_goals (user_id);

alter table public.finance_transactions enable row level security;
alter table public.finance_goals enable row level security;

drop policy if exists "own transactions" on public.finance_transactions;
create policy "own transactions" on public.finance_transactions
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "own goals" on public.finance_goals;
create policy "own goals" on public.finance_goals
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Account reminders (e.g. which username an investing account uses, plus a password
-- HINT). Never store real passwords here.
create table if not exists public.finance_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null,
  body text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists finance_notes_user_idx on public.finance_notes (user_id);
alter table public.finance_notes enable row level security;
drop policy if exists "own notes" on public.finance_notes;
create policy "own notes" on public.finance_notes for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
