create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique not null,
  full_name text,
  phone_number text,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  last_login timestamptz,
  is_active boolean default true,
  account_type text default 'free' check (account_type in ('free', 'basic', 'premium'))
);

create table if not exists public.job_seeker_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.users(id) on delete cascade,
  preferred_job_titles text[] default '{}',
  preferred_industries text[] default '{}',
  preferred_locations text[] default '{}',
  work_arrangement text check (work_arrangement in ('remote', 'on-site', 'hybrid', 'flexible')),
  employment_type text[] default array['full-time'],
  min_salary integer,
  max_salary integer,
  currency text default 'ZAR',
  experience_level text,
  years_of_experience integer,
  languages text[] default array['English'],
  availability_date date,
  work_authorization_sa boolean default false,
  willing_to_relocate boolean default false,
  profile_completed boolean default false,
  completion_percentage integer default 0,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  document_type text not null,
  file_name text not null,
  file_size integer not null,
  file_type text not null,
  storage_path text not null,
  title text,
  description text,
  is_primary boolean default false,
  is_verified boolean default false,
  extraction_status text default 'pending',
  extracted_data jsonb,
  extraction_error text,
  uploaded_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.job_listings (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  company_name text not null,
  description text,
  province text,
  city text,
  work_arrangement text,
  employment_type text,
  salary_min integer,
  salary_max integer,
  posted_date timestamptz default now(),
  closing_date timestamptz,
  is_active boolean default true,
  external_url text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  job_listing_id uuid references public.job_listings(id) on delete set null,
  status text default 'saved',
  cover_letter text,
  tailored_cv_url text,
  notes text,
  submitted_at timestamptz,
  follow_up_date date,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  type text not null,
  title text not null,
  message text,
  is_read boolean default false,
  read_at timestamptz,
  created_at timestamptz default now()
);

alter table public.users enable row level security;
alter table public.job_seeker_profiles enable row level security;
alter table public.documents enable row level security;
alter table public.job_listings enable row level security;
alter table public.applications enable row level security;
alter table public.notifications enable row level security;

drop policy if exists "Users can view own profile" on public.users;
create policy "Users can view own profile" on public.users for select using (auth.uid() = id);
drop policy if exists "Users can update own profile" on public.users;
create policy "Users can update own profile" on public.users for update using (auth.uid() = id);

drop policy if exists "Users can manage own profile" on public.job_seeker_profiles;
create policy "Users can manage own profile" on public.job_seeker_profiles for all using (auth.uid() = user_id);

drop policy if exists "Users can manage own documents" on public.documents;
create policy "Users can manage own documents" on public.documents for all using (auth.uid() = user_id);

drop policy if exists "Anyone can view active jobs" on public.job_listings;
create policy "Anyone can view active jobs" on public.job_listings for select using (is_active = true);

drop policy if exists "Users can manage own applications" on public.applications;
create policy "Users can manage own applications" on public.applications for all using (auth.uid() = user_id);

drop policy if exists "Users can manage own notifications" on public.notifications;
create policy "Users can manage own notifications" on public.notifications for all using (auth.uid() = user_id);

create index if not exists idx_applications_user_status on public.applications(user_id, status, updated_at desc);
create index if not exists idx_notifications_user_unread on public.notifications(user_id, is_read, created_at desc);

create or replace function public.handle_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_updated_at_users on public.users;
create trigger set_updated_at_users before update on public.users
for each row execute function public.handle_updated_at();

drop trigger if exists set_updated_at_profiles on public.job_seeker_profiles;
create trigger set_updated_at_profiles before update on public.job_seeker_profiles
for each row execute function public.handle_updated_at();
