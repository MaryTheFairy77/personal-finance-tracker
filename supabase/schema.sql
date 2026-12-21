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

-- Investment plan: dated buys/deposits to tick off, target allocation, TFSA limits.
create table if not exists public.finance_plan_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null,
  kind text not null default 'investment' check (kind in ('income', 'expense', 'saving', 'investment')),
  category text not null,
  -- 0 means a reminder-only step (nothing is logged when ticked)
  amount numeric(14, 2) not null check (amount >= 0),
  due_on date not null,
  done_on date,
  transaction_id uuid references public.finance_transactions (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists finance_plan_items_user_due_idx on public.finance_plan_items (user_id, due_on);
create index if not exists finance_plan_items_tx_idx on public.finance_plan_items (transaction_id);

create table if not exists public.finance_allocations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  ticker text not null,
  label text,
  target_pct numeric(5, 2) not null check (target_pct >= 0 and target_pct <= 100),
  tfsa boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, ticker)
);

create table if not exists public.finance_settings (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  tfsa_annual_limit numeric(14, 2) not null default 46000,
  tfsa_lifetime_limit numeric(14, 2) not null default 500000,
  tfsa_used_before_app numeric(14, 2) not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.finance_plan_items enable row level security;
alter table public.finance_allocations enable row level security;
alter table public.finance_settings enable row level security;

drop policy if exists "own plan items" on public.finance_plan_items;
create policy "own plan items" on public.finance_plan_items for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "own allocations" on public.finance_allocations;
create policy "own allocations" on public.finance_allocations for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "own settings" on public.finance_settings;
create policy "own settings" on public.finance_settings for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Kept in History but left out of charts, totals and goals.
alter table public.finance_transactions add column if not exists exclude_from_stats boolean not null default false;
