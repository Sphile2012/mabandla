create table if not exists public.saved_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  job_listing_id uuid references public.job_listings(id) on delete set null,
  source_url text not null,
  title text not null,
  company_name text not null,
  location text,
  source_name text,
  employment_type text,
  work_arrangement text,
  closing_date date,
  created_at timestamptz not null default now(),
  unique (user_id, source_url)
);

alter table public.saved_jobs enable row level security;
alter table public.saved_jobs force row level security;

drop policy if exists "Users manage own saved jobs" on public.saved_jobs;
create policy "Users manage own saved jobs" on public.saved_jobs
  for all using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create index if not exists idx_saved_jobs_user_created
  on public.saved_jobs(user_id, created_at desc);

grant all privileges on public.saved_jobs to service_role;
