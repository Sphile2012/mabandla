alter table public.job_listings
  add column if not exists employer_user_id uuid references public.users(id) on delete set null;

create index if not exists idx_job_listings_employer_user_id
  on public.job_listings(employer_user_id);
