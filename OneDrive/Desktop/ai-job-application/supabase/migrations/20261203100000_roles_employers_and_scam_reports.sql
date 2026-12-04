alter table public.users
  add column if not exists role text not null default 'jobseeker'
  check (role in ('jobseeker', 'employer', 'admin'));

create table if not exists public.employer_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.users(id) on delete cascade,
  company_name text not null,
  company_registration text,
  website text,
  province text,
  city text,
  logo_url text,
  verification_status text not null default 'pending'
    check (verification_status in ('pending', 'verified', 'rejected')),
  verification_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.scam_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.users(id) on delete set null,
  job_listing_id uuid references public.job_listings(id) on delete set null,
  source_url text,
  evidence text not null,
  status text not null default 'open'
    check (status in ('open', 'reviewing', 'resolved', 'dismissed')),
  admin_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.employer_profiles enable row level security;
alter table public.scam_reports enable row level security;

drop policy if exists "Employers manage own company profile" on public.employer_profiles;
create policy "Employers manage own company profile" on public.employer_profiles
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users create scam reports" on public.scam_reports;
create policy "Users create scam reports" on public.scam_reports
  for insert to authenticated
  with check (auth.uid() = user_id);

drop trigger if exists set_updated_at_employer_profiles on public.employer_profiles;
create trigger set_updated_at_employer_profiles before update on public.employer_profiles
  for each row execute function public.handle_updated_at();

drop trigger if exists set_updated_at_scam_reports on public.scam_reports;
create trigger set_updated_at_scam_reports before update on public.scam_reports
  for each row execute function public.handle_updated_at();

grant all privileges on public.employer_profiles, public.scam_reports to service_role;
