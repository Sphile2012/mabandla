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
    location: String(row.location || [row.city, row.province].filter(Boolean).join(', ') || 'Location not specified'),
    province: nullableString(row.province),
    city: nullableString(row.city),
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

export async function searchJobs(filters: { q?: string; location?: string; arrangement?: string; category?: 'student' } = {}): Promise<JobListing[]> {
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
