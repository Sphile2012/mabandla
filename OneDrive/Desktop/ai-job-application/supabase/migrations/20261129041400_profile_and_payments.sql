alter table public.job_seeker_profiles
  add column if not exists profile_details jsonb not null default '{}';

alter table public.users
  add column if not exists subscription_plan text not null default 'free'
    check (subscription_plan in ('free', 'starter', 'career_plus', 'premium_ai')),
  add column if not exists subscription_status text not null default 'free'
    check (subscription_status in ('free', 'active', 'cancelled', 'past_due')),
  add column if not exists payfast_subscription_id text,
  add column if not exists subscription_updated_at timestamptz;

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  provider_reference uuid not null unique,
  provider_transaction_id text unique,
  user_id uuid not null references public.users(id) on delete cascade,
  plan_id text not null check (plan_id in ('starter', 'career_plus', 'premium_ai')),
  amount numeric(10, 2) not null check (amount > 0),
  currency text not null default 'ZAR' check (currency = 'ZAR'),
  status text not null default 'pending' check (status in ('pending', 'complete', 'failed', 'cancelled')),
  subscription_id text,
  raw_notification jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.payments enable row level security;
drop policy if exists "Users can view own payments" on public.payments;
create policy "Users can view own payments" on public.payments
  for select using (auth.uid() = user_id);

drop trigger if exists set_updated_at_payments on public.payments;
create trigger set_updated_at_payments before update on public.payments
  for each row execute function public.handle_updated_at();

create index if not exists idx_payments_user_created
  on public.payments(user_id, created_at desc);

grant all privileges on public.payments to service_role;
grant all privileges on all sequences in schema public to service_role;
