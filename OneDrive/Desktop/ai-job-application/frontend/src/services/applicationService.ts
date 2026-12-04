import api from '../lib/api';
import type { Application, ApplicationStatus, InterviewDate } from '../types';
import { mapJob } from './jobService';

const statuses: ApplicationStatus[] = [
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
];

function nullableString(value: unknown): string | null {
  return typeof value === 'string' && value ? value : null;
}

function stringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
}

function interviewArray(value: unknown): InterviewDate[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is Record<string, unknown> =>
    Boolean(item) && typeof item === 'object' && typeof (item as Record<string, unknown>).date === 'string'
  ).map(item => ({
    date: String(item.date),
    type: typeof item.type === 'string' ? item.type : 'Interview',
    location: nullableString(item.location) || undefined,
    notes: nullableString(item.notes) || undefined,
    completed: item.completed === true
  }));
}

export function mapApplication(row: Record<string, unknown>): Application {
  const rawStatus = row.status;
  const status = statuses.includes(rawStatus as ApplicationStatus) ? rawStatus as ApplicationStatus : 'saved';
  const relatedJob = Array.isArray(row.job_listings) ? row.job_listings[0] : row.job_listings;
  const jobListing = relatedJob && typeof relatedJob === 'object'
    ? mapJob(relatedJob as Record<string, unknown>)
    : undefined;

  return {
    id: String(row.id),
    userId: String(row.user_id || ''),
    jobListingId: nullableString(row.job_listing_id),
    companyName: String(row.company_name || jobListing?.companyName || ''),
    jobTitle: String(row.job_title || jobListing?.title || ''),
    sourceUrl: nullableString(row.source_url) || nullableString(jobListing?.sourceUrl),
    status,
    cvVersionId: nullableString(row.cv_version_id),
    coverLetterId: nullableString(row.cover_letter_id),
    supportingDocuments: stringArray(row.supporting_documents),
    tailoredCvSuggestions: row.tailored_cv_suggestions && typeof row.tailored_cv_suggestions === 'object'
      ? row.tailored_cv_suggestions as Application['tailoredCvSuggestions']
      : null,
    coverLetterDraft: nullableString(row.cover_letter_draft),
    applicationAnswers: row.application_answers && typeof row.application_answers === 'object'
      ? row.application_answers as Record<string, string>
      : null,
    applicationReference: nullableString(row.application_reference),
    submittedAt: nullableString(row.submitted_at),
    lastUpdatedAt: nullableString(row.last_updated_at),
    followUpDate: nullableString(row.follow_up_date),
    notes: nullableString(row.notes),
    interviewDates: interviewArray(row.interview_dates),
    createdAt: String(row.created_at || ''),
    updatedAt: String(row.updated_at || ''),
    jobListing
  };
}

export interface NewApplication {
  companyName: string;
  jobTitle: string;
  sourceUrl?: string;
  status: ApplicationStatus;
  notes?: string;
  jobListingId?: string;
  applicationReference?: string;
  followUpDate?: string;
  interviewDates?: InterviewDate[];
}

export interface ApplicationUpdate {
  status?: ApplicationStatus;
  applicationReference?: string | null;
  notes?: string | null;
  followUpDate?: string | null;
  interviewDates?: InterviewDate[];
  tailoredCvSuggestions?: Application['tailoredCvSuggestions'];
  coverLetterDraft?: string | null;
  applicationAnswers?: Record<string, string> | null;
}

export async function getApplications(): Promise<Application[]> {
  const response = await api.get('/api/applications');
  if (!Array.isArray(response.data.data)) throw new Error('The server returned an invalid application list.');
  return response.data.data.map((row: Record<string, unknown>) => mapApplication(row));
}

export async function createApplication(input: NewApplication): Promise<Application> {
  const response = await api.post('/api/applications', {
    job_listing_id: input.jobListingId || null,
    company_name: input.companyName,
    job_title: input.jobTitle,
    source_url: input.sourceUrl || null,
    status: input.status,
    notes: input.notes || null,
    application_reference: input.applicationReference || null,
    follow_up_date: input.followUpDate || null,
    interview_dates: input.interviewDates || []
  });
  return mapApplication(response.data.data);
}

export async function updateApplicationStatus(id: string, status: ApplicationStatus): Promise<Application> {
  return updateApplication(id, { status });
}

export async function updateApplication(id: string, input: ApplicationUpdate): Promise<Application> {
  const response = await api.patch(`/api/applications/${id}`, {
    ...(input.status !== undefined ? { status: input.status } : {}),
    ...(input.applicationReference !== undefined ? { application_reference: input.applicationReference } : {}),
    ...(input.notes !== undefined ? { notes: input.notes } : {}),
    ...(input.followUpDate !== undefined ? { follow_up_date: input.followUpDate } : {}),
    ...(input.interviewDates !== undefined ? { interview_dates: input.interviewDates } : {}),
    ...(input.tailoredCvSuggestions !== undefined ? { tailored_cv_suggestions: input.tailoredCvSuggestions } : {}),
    ...(input.coverLetterDraft !== undefined ? { cover_letter_draft: input.coverLetterDraft } : {}),
    ...(input.applicationAnswers !== undefined ? { application_answers: input.applicationAnswers } : {})
  });
  return mapApplication(response.data.data);
}

export async function deleteApplication(id: string): Promise<void> {
  await api.delete(`/api/applications/${id}`);
}
