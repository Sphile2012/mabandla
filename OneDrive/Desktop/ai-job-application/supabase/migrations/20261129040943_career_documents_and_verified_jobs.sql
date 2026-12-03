alter table public.documents
  add column if not exists extraction_confirmed boolean not null default false;

alter table public.job_listings
  add column if not exists company_website text,
  add column if not exists location text,
  add column if not exists is_remote boolean not null default false,
  add column if not exists experience_level text,
  add column if not exists currency text not null default 'ZAR',
  add column if not exists requirements text[] not null default '{}',
  add column if not exists responsibilities text[] not null default '{}',
  add column if not exists benefits text[] not null default '{}',
  add column if not exists source_name text,
  add column if not exists source_url text,
  add column if not exists external_id text,
  add column if not exists is_verified boolean not null default false,
  add column if not exists verification_flags text[] not null default '{}',
  add column if not exists submitted_by uuid references public.users(id) on delete set null,
  add column if not exists verified_at timestamptz,
  add column if not exists verified_by uuid references public.users(id) on delete set null;

create index if not exists idx_verified_active_jobs
  on public.job_listings(is_verified, is_active, closing_date);

drop policy if exists "Anyone can view active jobs" on public.job_listings;
drop policy if exists "Anyone can view verified active jobs" on public.job_listings;
create policy "Anyone can view verified active jobs" on public.job_listings
  for select using (
    is_active = true
    and is_verified = true
    and source_name is not null
    and source_url like 'https://%'
    and (closing_date is null or closing_date::date >= current_date)
  );

create table if not exists public.match_alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  job_listing_id uuid not null references public.job_listings(id) on delete cascade,
  match_score integer not null check (match_score between 0 and 100),
  matching_skills text[] not null default '{}',
  match_reasons text[] not null default '{}',
  is_read boolean not null default false,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, job_listing_id)
);

alter table public.match_alerts enable row level security;
drop policy if exists "Users can view and update own match alerts" on public.match_alerts;
create policy "Users can view and update own match alerts" on public.match_alerts
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create index if not exists idx_match_alerts_unread
  on public.match_alerts(user_id, is_read, created_at desc);

create table if not exists public.cv_versions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  title text not null,
  content jsonb not null default '{}',
  target_job_listing_id uuid references public.job_listings(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.cv_versions enable row level security;
drop policy if exists "Users can manage own CV versions" on public.cv_versions;
create policy "Users can manage own CV versions" on public.cv_versions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop trigger if exists set_updated_at_cv_versions on public.cv_versions;
create trigger set_updated_at_cv_versions before update on public.cv_versions
  for each row execute function public.handle_updated_at();

grant usage on schema public to service_role;
grant all privileges on public.documents, public.job_listings, public.match_alerts, public.cv_versions to service_role;
grant all privileges on all sequences in schema public to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('cvs', 'cvs', false, 10485760, array[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'image/jpeg',
    'image/png'
  ]),
  ('documents', 'documents', false, 10485760, array[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'image/jpeg',
    'image/png'
  ])
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
