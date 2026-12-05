-- Taxxed initial schema. Review and apply in Supabase SQL Editor.
-- RLS is enabled from the beginning; users can only access their own rows.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  preferred_currency text not null default 'BDT',
  timezone text not null default 'Asia/Dhaka',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  account_type text not null check (account_type in ('cash','bank','mobile_wallet','savings','other')),
  currency text not null default 'BDT',
  opening_balance numeric(18,2) not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  kind text not null check (kind in ('income','expense')),
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.transactions (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  account_id uuid references public.accounts(id) on delete set null,
  kind text not null check (kind in ('income','expense','transfer')),
  amount numeric(18,2) not null check (amount > 0),
  currency text not null default 'BDT',
  category_id uuid references public.categories(id) on delete set null,
  category_name text,
  note text,
  occurred_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index if not exists transactions_user_date_idx
  on public.transactions(user_id, occurred_at desc);

alter table public.profiles enable row level security;
alter table public.accounts enable row level security;
alter table public.categories enable row level security;
alter table public.transactions enable row level security;

create policy "Profiles are private to owner" on public.profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

create policy "Accounts are private to owner" on public.accounts
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Categories are private to owner" on public.categories
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Transactions are private to owner" on public.transactions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Create a profile row when a new auth user registers.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', ''));
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();