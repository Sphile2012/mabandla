alter table public.users enable row level security;
alter table public.users force row level security;
alter table public.job_seeker_profiles enable row level security;
alter table public.job_seeker_profiles force row level security;
alter table public.documents enable row level security;
alter table public.documents force row level security;
alter table public.work_experience enable row level security;
alter table public.work_experience force row level security;
alter table public.education enable row level security;
alter table public.education force row level security;
alter table public.skills enable row level security;
alter table public.skills force row level security;
alter table public.job_listings enable row level security;
alter table public.job_listings force row level security;
alter table public.job_matches enable row level security;
alter table public.job_matches force row level security;
alter table public.applications enable row level security;
alter table public.applications force row level security;
alter table public.notifications enable row level security;
alter table public.notifications force row level security;
alter table public.match_alerts enable row level security;
alter table public.match_alerts force row level security;
alter table public.cv_versions enable row level security;
alter table public.cv_versions force row level security;
alter table public.payments enable row level security;
alter table public.payments force row level security;
alter table public.audit_logs enable row level security;
alter table public.audit_logs force row level security;

drop policy if exists "Users can view own profile" on public.users;
create policy "Users can view own profile" on public.users
  for select using (auth.uid() = id);
drop policy if exists "Users can update own profile" on public.users;
create policy "Users can update own profile" on public.users
  for update using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "Users can manage own profile" on public.job_seeker_profiles;
create policy "Users can manage own profile" on public.job_seeker_profiles
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users can manage own documents" on public.documents;
create policy "Users can manage own documents" on public.documents
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users can manage own work experience" on public.work_experience;
create policy "Users can manage own work experience" on public.work_experience
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users can manage own education" on public.education;
create policy "Users can manage own education" on public.education
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users can manage own skills" on public.skills;
create policy "Users can manage own skills" on public.skills
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users can view own matches" on public.job_matches;
create policy "Users can view own matches" on public.job_matches
  for select using (auth.uid() = user_id);
drop policy if exists "Users can update own matches" on public.job_matches;
create policy "Users can update own matches" on public.job_matches
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users can manage own applications" on public.applications;
create policy "Users can manage own applications" on public.applications
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users can manage own notifications" on public.notifications;
create policy "Users can manage own notifications" on public.notifications
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users can view and update own match alerts" on public.match_alerts;
create policy "Users can view and update own match alerts" on public.match_alerts
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users can manage own CV versions" on public.cv_versions;
create policy "Users can manage own CV versions" on public.cv_versions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users can view own payments" on public.payments;
create policy "Users can view own payments" on public.payments
  for select using (auth.uid() = user_id);

drop policy if exists "Anyone can view verified active jobs" on public.job_listings;
create policy "Anyone can view verified active jobs" on public.job_listings
  for select using (
    is_active = true
    and is_verified = true
    and source_name is not null
    and source_url like 'https://%'
    and (closing_date is null or closing_date::date >= current_date)
  );

revoke update (
  account_type,
  subscription_plan,
  subscription_status,
  payfast_subscription_id,
  subscription_updated_at
) on public.users from authenticated, anon;

drop policy if exists "Users can read their own private files" on storage.objects;
create policy "Users can read their own private files" on storage.objects
  for select to authenticated
  using (
    bucket_id in ('cvs', 'documents')
    and (storage.foldername(name))[1] = auth.uid()::text
  );
drop policy if exists "Users can upload their own private files" on storage.objects;
create policy "Users can upload their own private files" on storage.objects
  for insert to authenticated
  with check (
    bucket_id in ('cvs', 'documents')
    and (storage.foldername(name))[1] = auth.uid()::text
  );
drop policy if exists "Users can update their own private files" on storage.objects;
create policy "Users can update their own private files" on storage.objects
  for update to authenticated
  using (
    bucket_id in ('cvs', 'documents')
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id in ('cvs', 'documents')
    and (storage.foldername(name))[1] = auth.uid()::text
  );
drop policy if exists "Users can delete their own private files" on storage.objects;
create policy "Users can delete their own private files" on storage.objects
  for delete to authenticated
  using (
    bucket_id in ('cvs', 'documents')
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create or replace function public.calculate_profile_completion(p_user_id uuid)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  completion_score integer := 0;
begin
  if auth.uid() is not null and auth.uid() <> p_user_id then
    raise exception 'Cannot calculate another user''s profile';
  end if;
  if exists (select 1 from public.users where id = p_user_id and full_name is not null) then
    completion_score := completion_score + 10;
  end if;
  if exists (
    select 1 from public.job_seeker_profiles
    where user_id = p_user_id
      and coalesce(cardinality(preferred_job_titles), 0) > 0
      and coalesce(cardinality(preferred_locations), 0) > 0
  ) then
    completion_score := completion_score + 20;
  end if;
  if exists (
    select 1 from public.documents
    where user_id = p_user_id
      and document_type = 'cv'
      and extraction_status = 'completed'
  ) then
    completion_score := completion_score + 30;
  end if;
  if exists (select 1 from public.work_experience where user_id = p_user_id) then
    completion_score := completion_score + 15;
  end if;
  if exists (select 1 from public.education where user_id = p_user_id) then
    completion_score := completion_score + 10;
  end if;
  if exists (
    select 1 from public.skills
    where user_id = p_user_id
    limit 1
  ) then
    completion_score := completion_score + 5;
  end if;

  update public.job_seeker_profiles
  set completion_percentage = completion_score,
      profile_completed = (completion_score >= 80)
  where user_id = p_user_id;

  return completion_score;
end;
$$;
