alter table public.users
  add column if not exists subscription_trial_started_at timestamptz,
  add column if not exists subscription_trial_ends_at timestamptz;

alter table public.users
  drop constraint if exists users_subscription_status_check;

alter table public.users
  add constraint users_subscription_status_check
  check (subscription_status in ('free', 'trialing', 'active', 'cancelled', 'past_due'));

alter table public.payments
  add column if not exists is_trial boolean not null default false,
  add column if not exists trial_ends_at timestamptz;

with ranked_pending_payments as (
  select id, row_number() over (partition by user_id order by created_at desc, id desc) as pending_rank
  from public.payments
  where status = 'pending'
)
update public.payments as payments
set status = 'cancelled'
from ranked_pending_payments
where payments.id = ranked_pending_payments.id
  and ranked_pending_payments.pending_rank > 1;

create unique index if not exists payments_one_pending_per_user_idx
  on public.payments(user_id)
  where status = 'pending';
