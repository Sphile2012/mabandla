revoke insert, update, delete, truncate, references, trigger
  on table public.users, public.employer_profiles
  from public, anon, authenticated;

alter table public.employer_profiles force row level security;
alter table public.scam_reports force row level security;
