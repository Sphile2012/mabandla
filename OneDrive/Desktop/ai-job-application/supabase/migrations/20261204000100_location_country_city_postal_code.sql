alter table public.job_listings
  add column if not exists country text,
  add column if not exists postal_code text;

alter table public.employer_profiles
  add column if not exists country text,
  add column if not exists postal_code text;

update public.job_listings
set country = 'South Africa'
where country is null
  and (
    province in (
      'Eastern Cape', 'Free State', 'Gauteng', 'KwaZulu-Natal', 'Limpopo',
      'Mpumalanga', 'Northern Cape', 'North West', 'Western Cape'
    )
    or location ilike '%South Africa%'
  );

create index if not exists idx_job_listings_country_postal_code
  on public.job_listings(country, postal_code);
