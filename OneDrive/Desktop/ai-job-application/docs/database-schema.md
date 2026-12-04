# Database Schema

This document describes the PostgreSQL database schema for the AI Job Application Platform using Supabase.

## Tables

### users
Extends Supabase auth.users table with additional profile information.

```sql
CREATE TABLE public.users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT,
  phone_number TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  last_login TIMESTAMP WITH TIME ZONE,
  is_active BOOLEAN DEFAULT TRUE,
  account_type TEXT DEFAULT 'free' CHECK (account_type IN ('free', 'basic', 'premium')),
  role TEXT NOT NULL DEFAULT 'jobseeker' CHECK (role IN ('jobseeker', 'employer', 'admin'))
);

-- Enable Row Level Security
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

-- Users can only read/update their own data
CREATE POLICY "Users can view own profile" ON public.users
  FOR SELECT USING (auth.uid() = id);

CREATE POLICY "Users can update own profile" ON public.users
  FOR UPDATE USING (auth.uid() = id);
```

### employer_profiles
Stores company details and administrator-reviewed employer verification status.

```sql
CREATE TABLE public.employer_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
  company_name TEXT NOT NULL,
  company_registration TEXT,
  website TEXT,
  country TEXT,
  province TEXT,
  city TEXT,
  postal_code TEXT,
  verification_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (verification_status IN ('pending', 'verified', 'rejected')),
  verification_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.employer_profiles ENABLE ROW LEVEL SECURITY;
```

### job_seeker_profiles
Stores job seeker preferences and career information.

```sql
CREATE TABLE public.job_seeker_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  
  -- Job preferences
  preferred_job_titles TEXT[],
  preferred_industries TEXT[],
  preferred_locations TEXT[],
  work_arrangement TEXT CHECK (work_arrangement IN ('remote', 'on-site', 'hybrid', 'flexible')),
  employment_type TEXT[] DEFAULT ARRAY['full-time'],
  
  -- Salary and experience
  min_salary INTEGER,
  max_salary INTEGER,
  currency TEXT DEFAULT 'ZAR',
  experience_level TEXT CHECK (experience_level IN ('entry', 'junior', 'intermediate', 'senior', 'executive')),
  years_of_experience INTEGER,
  
  -- Personal details
  languages TEXT[] DEFAULT ARRAY['English'],
  availability_date DATE,
  work_authorization_sa BOOLEAN DEFAULT FALSE,
  willing_to_relocate BOOLEAN DEFAULT FALSE,
  
  -- Profile completeness
  profile_completed BOOLEAN DEFAULT FALSE,
  completion_percentage INTEGER DEFAULT 0,
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  UNIQUE(user_id)
);

ALTER TABLE public.job_seeker_profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own profile" ON public.job_seeker_profiles
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can manage own profile" ON public.job_seeker_profiles
  FOR ALL USING (auth.uid() = user_id);
```

### documents
Stores uploaded CVs and supporting documents.

```sql
CREATE TABLE public.documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  
  document_type TEXT NOT NULL CHECK (document_type IN ('cv', 'certificate', 'transcript', 'license', 'portfolio', 'reference', 'cover_letter', 'other')),
  file_name TEXT NOT NULL,
  file_size INTEGER NOT NULL,
  file_type TEXT NOT NULL,
  storage_path TEXT NOT NULL,
  
  -- Document metadata
  title TEXT,
  description TEXT,
  is_primary BOOLEAN DEFAULT FALSE,
  is_verified BOOLEAN DEFAULT FALSE,
  
  -- Extraction status
  extraction_status TEXT DEFAULT 'pending' CHECK (extraction_status IN ('pending', 'processing', 'completed', 'failed')),
  extracted_data JSONB,
  extraction_error TEXT,
  
  uploaded_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  CONSTRAINT unique_primary_cv UNIQUE NULLS NOT DISTINCT (user_id, is_primary) 
    WHERE (document_type = 'cv' AND is_primary = TRUE)
);

ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own documents" ON public.documents
  FOR ALL USING (auth.uid() = user_id);
```

### work_experience
Extracted or manually entered work history.

```sql
CREATE TABLE public.work_experience (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  
  job_title TEXT NOT NULL,
  company_name TEXT NOT NULL,
  company_location TEXT,
  employment_type TEXT,
  
  start_date DATE NOT NULL,
  end_date DATE,
  is_current BOOLEAN DEFAULT FALSE,
  
  description TEXT,
  achievements TEXT[],
  skills_used TEXT[],
  
  -- Verification
  is_verified BOOLEAN DEFAULT FALSE,
  extracted_from_cv BOOLEAN DEFAULT FALSE,
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE public.work_experience ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own work experience" ON public.work_experience
  FOR ALL USING (auth.uid() = user_id);
```

### education
Educational qualifications.

```sql
CREATE TABLE public.education (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  
  institution_name TEXT NOT NULL,
  degree_type TEXT NOT NULL,
  field_of_study TEXT NOT NULL,
  location TEXT,
  
  start_date DATE,
  end_date DATE,
  is_current BOOLEAN DEFAULT FALSE,
  
  grade TEXT,
  achievements TEXT[],
  
  -- Verification
  is_verified BOOLEAN DEFAULT FALSE,
  extracted_from_cv BOOLEAN DEFAULT FALSE,
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE public.education ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own education" ON public.education
  FOR ALL USING (auth.uid() = user_id);
```

### skills
User skills and proficiency levels.

```sql
CREATE TABLE public.skills (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  
  skill_name TEXT NOT NULL,
  category TEXT,
  proficiency_level TEXT CHECK (proficiency_level IN ('beginner', 'intermediate', 'advanced', 'expert')),
  years_of_experience INTEGER,
  
  -- Verification
  is_verified BOOLEAN DEFAULT FALSE,
  extracted_from_cv BOOLEAN DEFAULT FALSE,
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  UNIQUE(user_id, skill_name)
);

ALTER TABLE public.skills ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own skills" ON public.skills
  FOR ALL USING (auth.uid() = user_id);
```

### job_listings
Scraped or integrated job vacancies.

```sql
CREATE TABLE public.job_listings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employer_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  
  -- Basic info
  title TEXT NOT NULL,
  company_name TEXT NOT NULL,
  company_website TEXT,
  
  -- Location
  location TEXT NOT NULL,
  country TEXT,
  province TEXT,
  city TEXT,
  postal_code TEXT,
  is_remote BOOLEAN DEFAULT FALSE,
  work_arrangement TEXT,
  
  -- Job details
  employment_type TEXT NOT NULL,
  experience_level TEXT,
  salary_min INTEGER,
  salary_max INTEGER,
  currency TEXT DEFAULT 'ZAR',
  
  description TEXT NOT NULL,
  requirements TEXT[],
  responsibilities TEXT[],
  benefits TEXT[],
  
  -- Source
  source_name TEXT NOT NULL,
  source_url TEXT NOT NULL UNIQUE,
  external_id TEXT,
  
  -- Dates
  posted_date DATE,
  closing_date DATE,
  scraped_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  last_verified TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  -- Status
  is_active BOOLEAN DEFAULT TRUE,
  is_verified BOOLEAN DEFAULT FALSE,
  verification_flags TEXT[],
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_job_listings_active ON public.job_listings(is_active, posted_date DESC);
CREATE INDEX idx_job_listings_location ON public.job_listings(province, city);
CREATE INDEX idx_job_listings_country_postal_code ON public.job_listings(country, postal_code);
CREATE INDEX idx_job_listings_closing_date ON public.job_listings(closing_date) WHERE is_active = TRUE;
CREATE INDEX idx_job_listings_employer_user_id ON public.job_listings(employer_user_id);

ALTER TABLE public.job_listings ENABLE ROW LEVEL SECURITY;

-- Everyone can read active job listings
CREATE POLICY "Anyone can view active jobs" ON public.job_listings
  FOR SELECT USING (is_active = TRUE);
```

### job_matches
AI-generated job matches with explanations.

```sql
CREATE TABLE public.job_matches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  job_listing_id UUID NOT NULL REFERENCES public.job_listings(id) ON DELETE CASCADE,
  
  -- Match scoring
  match_score INTEGER NOT NULL CHECK (match_score >= 0 AND match_score <= 100),
  matching_skills TEXT[],
  missing_requirements TEXT[],
  match_reasons TEXT[],
  
  -- Eligibility
  eligibility_status TEXT CHECK (eligibility_status IN ('eligible', 'partially_eligible', 'not_eligible', 'unclear')),
  eligibility_notes TEXT[],
  
  -- User actions
  is_saved BOOLEAN DEFAULT FALSE,
  is_dismissed BOOLEAN DEFAULT FALSE,
  user_rating INTEGER CHECK (user_rating >= 1 AND user_rating <= 5),
  
  calculated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  UNIQUE(user_id, job_listing_id)
);

CREATE INDEX idx_job_matches_user_score ON public.job_matches(user_id, match_score DESC);

ALTER TABLE public.job_matches ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own matches" ON public.job_matches
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can update own matches" ON public.job_matches
  FOR UPDATE USING (auth.uid() = user_id);
```

### applications
Job application tracking.

```sql
CREATE TABLE public.applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  job_listing_id UUID REFERENCES public.job_listings(id) ON DELETE SET NULL,
  
  -- Application details
  company_name TEXT NOT NULL,
  job_title TEXT NOT NULL,
  source_url TEXT,
  
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN (
    'saved',
    'preparing',
    'awaiting_approval',
    'submitted',
    'assessment',
    'interview',
    'offer',
    'rejected',
    'withdrawn',
    'closed'
  )),
  
  -- Documents used
  cv_version_id UUID REFERENCES public.documents(id),
  cover_letter_id UUID REFERENCES public.documents(id),
  supporting_documents UUID[],
  
  -- AI assistance
  tailored_cv_suggestions JSONB,
  cover_letter_draft TEXT,
  application_answers JSONB,
  
  -- Tracking
  application_reference TEXT,
  submitted_at TIMESTAMP WITH TIME ZONE,
  last_updated_at TIMESTAMP WITH TIME ZONE,
  follow_up_date DATE,
  
  -- Notes
  notes TEXT,
  interview_dates JSONB,
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_applications_user_status ON public.applications(user_id, status, updated_at DESC);
CREATE INDEX idx_applications_follow_up ON public.applications(user_id, follow_up_date) 
  WHERE follow_up_date IS NOT NULL AND status NOT IN ('rejected', 'withdrawn', 'closed');

ALTER TABLE public.applications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own applications" ON public.applications
  FOR ALL USING (auth.uid() = user_id);
```

### notifications
User notifications and reminders.

```sql
CREATE TABLE public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  
  notification_type TEXT NOT NULL CHECK (notification_type IN (
    'new_match',
    'closing_soon',
    'approval_needed',
    'interview_reminder',
    'follow_up_reminder',
    'status_update',
    'system'
  )),
  
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  
  -- Related entities
  job_listing_id UUID REFERENCES public.job_listings(id) ON DELETE SET NULL,
  application_id UUID REFERENCES public.applications(id) ON DELETE SET NULL,
  
  -- Delivery
  is_read BOOLEAN DEFAULT FALSE,
  read_at TIMESTAMP WITH TIME ZONE,
  delivery_channel TEXT[] DEFAULT ARRAY['in_app'],
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_notifications_user_unread ON public.notifications(user_id, created_at DESC) 
  WHERE is_read = FALSE;

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own notifications" ON public.notifications
  FOR ALL USING (auth.uid() = user_id);
```

### audit_logs
Security and compliance audit trail.

```sql
CREATE TABLE public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  
  action_type TEXT NOT NULL,
  entity_type TEXT,
  entity_id UUID,
  
  details JSONB,
  ip_address INET,
  user_agent TEXT,
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_audit_logs_user ON public.audit_logs(user_id, created_at DESC);
CREATE INDEX idx_audit_logs_action ON public.audit_logs(action_type, created_at DESC);

-- Only admins can view audit logs (implement admin role separately)
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
```

## Storage Buckets

Create the following storage buckets in Supabase:

### cvs
- Public: false
- File size limit: 10 MB
- Allowed MIME types: application/pdf, application/msword, application/vnd.openxmlformats-officedocument.wordprocessingml.document

### documents
- Public: false
- File size limit: 10 MB
- Allowed MIME types: application/pdf, image/jpeg, image/png, image/jpg

### generated_documents
- Public: false
- File size limit: 5 MB
- Allowed MIME types: application/pdf, application/msword, application/vnd.openxmlformats-officedocument.wordprocessingml.document

## Functions and Triggers

### Update timestamp trigger

```sql
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply to all tables with updated_at
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON public.users
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_job_seeker_profiles_updated_at BEFORE UPDATE ON public.job_seeker_profiles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_documents_updated_at BEFORE UPDATE ON public.documents
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_work_experience_updated_at BEFORE UPDATE ON public.work_experience
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_education_updated_at BEFORE UPDATE ON public.education
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_job_listings_updated_at BEFORE UPDATE ON public.job_listings
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_applications_updated_at BEFORE UPDATE ON public.applications
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
```

### Profile completion calculator

```sql
CREATE OR REPLACE FUNCTION calculate_profile_completion(p_user_id UUID)
RETURNS INTEGER AS $$
DECLARE
  completion_score INTEGER := 0;
BEGIN
  -- Basic profile (20 points)
  IF EXISTS (SELECT 1 FROM public.users WHERE id = p_user_id AND full_name IS NOT NULL) THEN
    completion_score := completion_score + 10;
  END IF;
  
  -- Job preferences (20 points)
  IF EXISTS (
    SELECT 1 FROM public.job_seeker_profiles 
    WHERE user_id = p_user_id 
    AND array_length(preferred_job_titles, 1) > 0
    AND array_length(preferred_locations, 1) > 0
  ) THEN
    completion_score := completion_score + 20;
  END IF;
  
  -- CV uploaded (30 points)
  IF EXISTS (
    SELECT 1 FROM public.documents 
    WHERE user_id = p_user_id 
    AND document_type = 'cv'
    AND extraction_status = 'completed'
  ) THEN
    completion_score := completion_score + 30;
  END IF;
  
  -- Work experience (15 points)
  IF EXISTS (SELECT 1 FROM public.work_experience WHERE user_id = p_user_id) THEN
    completion_score := completion_score + 15;
  END IF;
  
  -- Education (10 points)
  IF EXISTS (SELECT 1 FROM public.education WHERE user_id = p_user_id) THEN
    completion_score := completion_score + 10;
  END IF;
  
  -- Skills (5 points)
  IF EXISTS (SELECT 1 FROM public.skills WHERE user_id = p_user_id LIMIT 3) THEN
    completion_score := completion_score + 5;
  END IF;
  
  -- Update profile
  UPDATE public.job_seeker_profiles 
  SET 
    completion_percentage = completion_score,
    profile_completed = (completion_score >= 80)
  WHERE user_id = p_user_id;
  
  RETURN completion_score;
END;
$$ LANGUAGE plpgsql;
```

## Initial Setup Script

Run this after creating the tables:

```sql
-- Enable necessary extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- Create indexes for full-text search on job listings
CREATE INDEX idx_job_listings_title_trgm ON public.job_listings USING gin (title gin_trgm_ops);
CREATE INDEX idx_job_listings_description_trgm ON public.job_listings USING gin (description gin_trgm_ops);
```
