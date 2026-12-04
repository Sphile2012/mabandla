import api from '../lib/api';
import type { JobListing } from '../types';

export interface CalculatedJobMatch {
  job: JobListing;
  matchScore: number;
  matchingSkills: string[];
  missingRequirements: string[];
  matchReasons: string[];
  eligibilityStatus: 'eligible' | 'partially_eligible' | 'unclear';
}

function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
}

function nullableString(value: unknown): string | null {
  return typeof value === 'string' && value ? value : null;
}

export function mapJob(row: Record<string, unknown>): JobListing {
  return {
    id: String(row.id),
    title: String(row.title || ''),
    companyName: String(row.company_name || ''),
    companyWebsite: nullableString(row.company_website),
    location: String(row.location || [row.city, row.province, row.country, row.postal_code].filter(Boolean).join(', ') || 'Location not specified'),
    country: nullableString(row.country),
    province: nullableString(row.province),
    city: nullableString(row.city),
    postalCode: nullableString(row.postal_code),
    isRemote: Boolean(row.is_remote),
    workArrangement: nullableString(row.work_arrangement),
    employmentType: String(row.employment_type || 'Not specified'),
    experienceLevel: nullableString(row.experience_level),
    salaryMin: typeof row.salary_min === 'number' ? row.salary_min : null,
    salaryMax: typeof row.salary_max === 'number' ? row.salary_max : null,
    currency: String(row.currency || 'ZAR'),
    description: String(row.description || ''),
    requirements: strings(row.requirements),
    responsibilities: strings(row.responsibilities),
    benefits: strings(row.benefits),
    sourceName: String(row.source_name || ''),
    sourceUrl: String(row.source_url || ''),
    externalId: nullableString(row.external_id),
    postedDate: nullableString(row.posted_date),
    closingDate: nullableString(row.closing_date),
    scrapedAt: String(row.scraped_at || ''),
    lastVerified: String(row.last_verified || ''),
    isActive: Boolean(row.is_active),
    isVerified: Boolean(row.is_verified),
    verificationFlags: strings(row.verification_flags),
    createdAt: String(row.created_at || ''),
    updatedAt: String(row.updated_at || '')
  };
}

export async function getVerifiedJobs(): Promise<JobListing[]> {
  const response = await api.get('/api/jobs');
  return (response.data.data || []).map((row: Record<string, unknown>) => mapJob(row));
}

export async function searchJobs(filters: {
  q?: string;
  location?: string;
  country?: string;
  province?: string;
  city?: string;
  postalCode?: string;
  arrangement?: string;
  employmentType?: string;
  category?: 'student';
} = {}): Promise<JobListing[]> {
  const response = await api.get('/api/jobs/search', { params: filters });
  return (response.data.data || []).map((row: Record<string, unknown>) => mapJob(row));
}

export async function getJobMatches(): Promise<CalculatedJobMatch[]> {
  const response = await api.get('/api/jobs/matches');
  return (response.data.data || []).map((match: Record<string, unknown>) => ({
    job: mapJob({
      id: match.id,
      title: match.title,
      company_name: match.companyName,
      location: match.location,
      country: match.country,
      province: match.province,
      city: match.city,
      postal_code: match.postalCode,
      description: match.description,
      source_name: match.sourceName,
      source_url: match.sourceUrl,
      closing_date: match.closingDate,
      is_active: true,
      is_verified: true
    }),
    matchScore: Number(match.matchScore || 0),
    matchingSkills: strings(match.matchingSkills),
    missingRequirements: strings(match.missingRequirements),
    matchReasons: strings(match.matchReasons),
    eligibilityStatus: match.eligibilityStatus === 'eligible' || match.eligibilityStatus === 'partially_eligible'
      ? match.eligibilityStatus
      : 'unclear'
  }));
}

export interface SavedJob {
  id: string;
  jobListingId: string | null;
  sourceUrl: string;
  title: string;
  companyName: string;
  location: string | null;
  sourceName: string | null;
  employmentType: string | null;
  workArrangement: string | null;
  closingDate: string | null;
  createdAt: string;
}

export async function getSavedJobs(): Promise<SavedJob[]> {
  const response = await api.get('/api/jobs/saved');
  return (response.data.data || []).map((row: Record<string, unknown>) => ({
    id: String(row.id),
    jobListingId: nullableString(row.job_listing_id),
    sourceUrl: String(row.source_url || ''),
    title: String(row.title || ''),
    companyName: String(row.company_name || ''),
    location: nullableString(row.location),
    sourceName: nullableString(row.source_name),
    employmentType: nullableString(row.employment_type),
    workArrangement: nullableString(row.work_arrangement),
    closingDate: nullableString(row.closing_date),
    createdAt: String(row.created_at || '')
  }));
}

export async function saveJob(job: JobListing): Promise<SavedJob> {
  const response = await api.post('/api/jobs/saved', {
    job_listing_id: /^[0-9a-f]{8}-/i.test(job.id) ? job.id : undefined,
    source_url: job.sourceUrl,
    title: job.title,
    company_name: job.companyName,
    location: job.location,
    source_name: job.sourceName,
    employment_type: job.employmentType,
    work_arrangement: job.workArrangement
  });
  const row = response.data.data as Record<string, unknown>;
  return {
    id: String(row.id),
    jobListingId: nullableString(row.job_listing_id),
    sourceUrl: String(row.source_url || ''),
    title: String(row.title || ''),
    companyName: String(row.company_name || ''),
    location: nullableString(row.location),
    sourceName: nullableString(row.source_name),
    employmentType: nullableString(row.employment_type),
    workArrangement: nullableString(row.work_arrangement),
    closingDate: nullableString(row.closing_date),
    createdAt: String(row.created_at || '')
  };
}

export async function removeSavedJob(sourceUrl: string): Promise<void> {
  await api.delete('/api/jobs/saved', { params: { source_url: sourceUrl } });
}
