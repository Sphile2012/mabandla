import { supabase } from '../lib/supabase.js';
import { AppError } from '../middleware/errorHandler.js';
import { extractSkills } from './documentExtraction.js';

export interface MatchedJob {
  id: string;
  title: string;
  companyName: string;
  location: string;
  country: string | null;
  province: string | null;
  city: string | null;
  postalCode: string | null;
  description: string;
  sourceName: string;
  sourceUrl: string;
  closingDate: string | null;
  matchScore: number;
  matchingSkills: string[];
  missingRequirements: string[];
  matchReasons: string[];
  eligibilityStatus: 'eligible' | 'partially_eligible' | 'unclear';
}

interface JobRow {
  id: string;
  title: string;
  company_name: string;
  description: string | null;
  location: string | null;
  country: string | null;
  city: string | null;
  province: string | null;
  postal_code: string | null;
  source_name: string;
  source_url: string;
  requirements: string[] | null;
  responsibilities: string[] | null;
  benefits: string[] | null;
  work_arrangement: string | null;
  employment_type: string | null;
  experience_level: string | null;
  closing_date: string | null;
  is_active: boolean;
  is_verified: boolean;
}

function normalized(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function containsPhrase(haystack: string, phrase: string): boolean {
  const text = normalized(haystack);
  const term = normalized(phrase);
  return term.length > 1 && (` ${text} `).includes(` ${term} `);
}

function isPubliclyVerified(job: JobRow): boolean {
  const today = new Date().toISOString().slice(0, 10);
  return job.is_active
    && job.is_verified
    && Boolean(job.source_name?.trim())
    && /^https:\/\/[^/\s]+/i.test(job.source_url || '')
    && !/\.example(?:\/|$)/i.test(job.source_url || '')
    && (!job.closing_date || job.closing_date.slice(0, 10) >= today);
}

function computeMatch(
  job: JobRow,
  profile: Record<string, unknown> | null,
  confirmedSkills: string[],
  confirmedQualifications: string[]
): MatchedJob | null {
  const evidence = [...new Set([...confirmedSkills, ...confirmedQualifications])];
  if (!profile && evidence.length === 0) return null;

  const jobText = [
    job.title,
    job.description || '',
    ...(job.requirements || []),
    ...(job.responsibilities || [])
  ].join(' ');
  const requiredSkills = extractSkills(jobText);
  const matchingSkills = evidence.filter((item) => containsPhrase(jobText, item));
  const missingRequirements = requiredSkills.filter(
    (skill) => !evidence.some((item) => containsPhrase(item, skill))
  );
  const reasons: string[] = [];

  let score = 0;
  if (requiredSkills.length > 0) {
    score += Math.round((matchingSkills.length / requiredSkills.length) * 70);
    if (matchingSkills.length > 0) {
      reasons.push(`${matchingSkills.length} confirmed skill or qualification match(es)`);
    }
  }

  const preferredTitles = Array.isArray(profile?.preferred_job_titles)
    ? profile.preferred_job_titles.filter((item): item is string => typeof item === 'string')
    : [];
  const titleMatches = preferredTitles.some((title) => containsPhrase(job.title, title));
  if (titleMatches) {
    score += 15;
    reasons.push('Job title matches a role you prefer');
  }

  const preferredLocations = Array.isArray(profile?.preferred_locations)
    ? profile.preferred_locations.filter((item): item is string => typeof item === 'string')
    : [];
  const jobLocation = [job.location, job.city, job.province, job.country, job.postal_code].filter(Boolean).join(' ');
  const locationMatches = preferredLocations.some((location) =>
    containsPhrase(jobLocation, location) || containsPhrase(location, jobLocation)
  );
  if (locationMatches) {
    score += 5;
    reasons.push('Location matches a place you selected');
  }

  if (profile?.work_arrangement && job.work_arrangement
    && normalized(String(profile.work_arrangement)) === normalized(job.work_arrangement)) {
    score += 10;
    reasons.push('Work arrangement matches your preference');
  }

  if (requiredSkills.length === 0 && !titleMatches) return null;
  if (evidence.length === 0 && !titleMatches) return null;

  const roundedScore = Math.min(100, score);
  if (roundedScore < 65) return null;
  const coverage = requiredSkills.length > 0 ? matchingSkills.length / requiredSkills.length : 0;

  return {
    id: job.id,
    title: job.title,
    companyName: job.company_name,
    location: job.location || [job.city, job.province, job.country, job.postal_code].filter(Boolean).join(', ') || 'Location not specified',
    country: job.country,
    province: job.province,
    city: job.city,
    postalCode: job.postal_code,
    description: job.description || '',
    sourceName: job.source_name,
    sourceUrl: job.source_url,
    closingDate: job.closing_date,
    matchScore: roundedScore,
    matchingSkills,
    missingRequirements,
    matchReasons: reasons,
    eligibilityStatus: coverage >= 0.8 ? 'eligible' : coverage > 0 ? 'partially_eligible' : 'unclear'
  };
}

export async function calculateJobMatches(userId: string): Promise<MatchedJob[]> {
  const [profileResult, documentsResult, jobsResult] = await Promise.all([
    supabase.from('job_seeker_profiles')
      .select('preferred_job_titles, preferred_locations, work_arrangement, profile_details')
      .eq('user_id', userId)
      .maybeSingle(),
    supabase.from('documents')
      .select('extracted_data')
      .eq('user_id', userId)
      .eq('extraction_confirmed', true),
    supabase.from('job_listings')
      .select('id, title, company_name, description, location, country, city, province, postal_code, source_name, source_url, requirements, responsibilities, work_arrangement, employment_type, experience_level, closing_date, is_active, is_verified')
      .eq('is_active', true)
      .eq('is_verified', true)
      .not('source_name', 'is', null)
      .like('source_url', 'https://%')
      .limit(200)
  ]);

  if (profileResult.error || documentsResult.error || jobsResult.error) {
    throw profileResult.error || documentsResult.error || jobsResult.error;
  }

  const confirmedSkills: string[] = [];
  const confirmedQualifications: string[] = [];
  const profileDetails = profileResult.data?.profile_details;
  if (profileDetails && typeof profileDetails === 'object' && !Array.isArray(profileDetails)) {
    if (Array.isArray(profileDetails.skills)) {
      confirmedSkills.push(...profileDetails.skills.filter((value: unknown): value is string => typeof value === 'string'));
    }
    if (Array.isArray(profileDetails.certifications)) {
      confirmedSkills.push(...profileDetails.certifications.filter((value: unknown): value is string => typeof value === 'string'));
    }
    if (Array.isArray(profileDetails.qualifications)) {
      confirmedQualifications.push(...profileDetails.qualifications.filter((value: unknown): value is string => typeof value === 'string'));
    }
  }
  for (const document of documentsResult.data || []) {
    const extracted = document.extracted_data;
    if (!extracted || typeof extracted !== 'object') continue;
    if (Array.isArray(extracted.skills)) {
      confirmedSkills.push(...extracted.skills.filter((value: unknown): value is string => typeof value === 'string'));
    }
    if (Array.isArray(extracted.qualifications)) {
      confirmedQualifications.push(...extracted.qualifications.filter((value: unknown): value is string => typeof value === 'string'));
    }
  }

  const profile = profileResult.data as Record<string, unknown> | null;
  return ((jobsResult.data || []) as JobRow[])
    .filter(isPubliclyVerified)
    .map((job) => computeMatch(job, profile, [...new Set(confirmedSkills)], [...new Set(confirmedQualifications)]))
    .filter((match): match is MatchedJob => match !== null)
    .sort((a, b) => b.matchScore - a.matchScore);
}

export async function refreshMatchAlerts(userId: string): Promise<MatchedJob[]> {
  const matches = await calculateJobMatches(userId);
  const qualifyingMatches = matches.filter((match) => match.matchScore >= 65);

  if (qualifyingMatches.length > 0) {
    const { error } = await supabase.from('match_alerts').upsert(
      qualifyingMatches.map((match) => ({
        user_id: userId,
        job_listing_id: match.id,
        match_score: match.matchScore,
        matching_skills: match.matchingSkills,
        match_reasons: match.matchReasons
      })),
      { onConflict: 'user_id,job_listing_id', ignoreDuplicates: true }
    );
    if (error) throw error;
  }

  return matches;
}

export async function getMatchAlerts(userId: string) {
  const matches = await refreshMatchAlerts(userId);
  const { data, error } = await supabase.from('match_alerts')
    .select('id, job_listing_id, match_score, matching_skills, match_reasons, is_read, read_at, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw error;

  const byJobId = new Map(matches.map((match) => [match.id, match]));
  return (data || []).map((alert) => ({
    id: alert.id,
    jobListingId: alert.job_listing_id,
    matchScore: alert.match_score,
    matchingSkills: alert.matching_skills || [],
    matchReasons: alert.match_reasons || [],
    isRead: alert.is_read,
    readAt: alert.read_at,
    createdAt: alert.created_at,
    job: byJobId.get(alert.job_listing_id) || null
  }));
}

export function assertMatchAlertId(value: string): void {
  if (!/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(value)) {
    throw new AppError(400, 'Invalid alert id');
  }
}
