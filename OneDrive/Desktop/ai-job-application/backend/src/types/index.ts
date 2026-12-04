import { Request } from 'express';

// Extend Express Request to include authenticated user
export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
    role?: string;
  };
}

// Shared types are defined below for backend use. Keep in sync with frontend/src/types.

// Service-specific types
export interface CVExtractionResult {
  success: boolean;
  data?: ExtractedCVData;
  error?: string;
}

export interface JobMatchingResult {
  jobListingId: string;
  matchScore: number;
  matchingSkills: string[];
  missingRequirements: string[];
  matchReasons: string[];
  eligibilityStatus: 'eligible' | 'partially_eligible' | 'not_eligible' | 'unclear';
  eligibilityNotes: string[];
}

export interface CoverLetterGenerationParams {
  userId: string;
  jobListing: JobListing;
  userProfile: JobSeekerProfile;
  workExperience: WorkExperience[];
  tone?: 'professional' | 'friendly' | 'confident';
}

export interface CVTailoringParams {
  userId: string;
  jobListing: JobListing;
  currentCV: Document;
  userProfile: JobSeekerProfile;
}

// AI Service Types
export interface AIPromptContext {
  userProfile?: JobSeekerProfile;
  jobListing?: JobListing;
  workExperience?: WorkExperience[];
  education?: Education[];
  skills?: Skill[];
}

export interface AIGenerationOptions {
  maxTokens?: number;
  temperature?: number;
  model?: string;
}

// File Upload Types
export interface FileUploadResult {
  fileName: string;
  fileSize: number;
  fileType: string;
  storagePath: string;
  url?: string;
}

// Job Scraping Types
export interface JobScrapingSource {
  name: string;
  url: string;
  type: 'rss' | 'api' | 'scrape';
  enabled: boolean;
  lastScraped?: string;
}

export interface ScrapedJob {
  title: string;
  companyName: string;
  location: string;
  description: string;
  sourceUrl: string;
  postedDate?: string;
  closingDate?: string;
  [key: string]: any;
}

// Validation Types
export interface ValidationError {
  field: string;
  message: string;
  value?: any;
}

// Shared types definition
export interface User {
  id: string;
  email: string;
  fullName: string | null;
  phoneNumber: string | null;
  createdAt: string;
  updatedAt: string;
  lastLogin: string | null;
  isActive: boolean;
  accountType: 'free' | 'basic' | 'premium';
  role: 'jobseeker' | 'employer' | 'admin';
}

export interface JobSeekerProfile {
  id: string;
  userId: string;
  preferredJobTitles: string[];
  preferredIndustries: string[];
  preferredLocations: string[];
  profileDetails: ProfileDetails;
  workArrangement: 'remote' | 'on-site' | 'hybrid' | 'flexible' | null;
  employmentType: string[];
  minSalary: number | null;
  maxSalary: number | null;
  currency: string;
  experienceLevel: 'entry' | 'junior' | 'intermediate' | 'senior' | 'executive' | null;
  yearsOfExperience: number | null;
  languages: string[];
  availabilityDate: string | null;
  workAuthorizationSa: boolean;
  willingToRelocate: boolean;
  profileCompleted: boolean;
  completionPercentage: number;
  createdAt: string;
  updatedAt: string;
}

export interface Document {
  id: string;
  userId: string;
  documentType: 'cv' | 'certificate' | 'transcript' | 'license' | 'portfolio' | 'reference' | 'cover_letter' | 'other';
  fileName: string;
  fileSize: number;
  fileType: string;
  storagePath: string;
  title: string | null;
  description: string | null;
  isPrimary: boolean;
  isVerified: boolean;
  extractionConfirmed: boolean;
  extractionStatus: 'pending' | 'processing' | 'completed' | 'failed';
  extractedData: ExtractedCVData | null;
  extractionError: string | null;
  uploadedAt: string;
  updatedAt: string;
}

export interface ExtractedCVData {
  personalInfo?: {
    fullName?: string;
    email?: string;
    phone?: string;
    location?: string;
    country?: string;
    province?: string;
    city?: string;
    postalCode?: string;
    linkedIn?: string;
    portfolio?: string;
  };
  summary?: string;
  workExperience?: Array<{
    jobTitle: string;
    companyName: string;
    location?: string;
    startDate: string;
    endDate?: string;
    isCurrent: boolean;
    description?: string;
    achievements?: string[];
  }>;
  education?: Array<{
    institutionName: string;
    degreeType: string;
    fieldOfStudy: string;
    location?: string;
    startDate?: string;
    endDate?: string;
    grade?: string;
  }>;
  skills?: string[];
  qualifications?: string[];
  certifications?: string[];
  languages?: string[];
}

export interface ProfileDetails {
  location?: string;
  country?: string;
  province?: string;
  city?: string;
  postalCode?: string;
  linkedIn?: string;
  portfolio?: string;
  profilePhotoUrl?: string;
  summary?: string;
  workExperience?: NonNullable<ExtractedCVData['workExperience']>;
  education?: NonNullable<ExtractedCVData['education']>;
  skills?: string[];
  qualifications?: string[];
  certifications?: string[];
  references?: string[];
  profileVisibility?: 'private' | 'public' | 'hidden_from_employer';
}

export interface WorkExperience {
  id: string;
  userId: string;
  jobTitle: string;
  companyName: string;
  companyLocation: string | null;
  employmentType: string | null;
  startDate: string;
  endDate: string | null;
  isCurrent: boolean;
  description: string | null;
  achievements: string[];
  skillsUsed: string[];
  isVerified: boolean;
  extractedFromCv: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Education {
  id: string;
  userId: string;
  institutionName: string;
  degreeType: string;
  fieldOfStudy: string;
  location: string | null;
  startDate: string | null;
  endDate: string | null;
  isCurrent: boolean;
  grade: string | null;
  achievements: string[];
  isVerified: boolean;
  extractedFromCv: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Skill {
  id: string;
  userId: string;
  skillName: string;
  category: string | null;
  proficiencyLevel: 'beginner' | 'intermediate' | 'advanced' | 'expert' | null;
  yearsOfExperience: number | null;
  isVerified: boolean;
  extractedFromCv: boolean;
  createdAt: string;
}

export interface JobListing {
  id: string;
  title: string;
  companyName: string;
  companyWebsite: string | null;
  location: string;
  country: string | null;
  province: string | null;
  city: string | null;
  postalCode: string | null;
  isRemote: boolean;
  workArrangement: string | null;
  employmentType: string;
  experienceLevel: string | null;
  salaryMin: number | null;
  salaryMax: number | null;
  currency: string;
  description: string;
  requirements: string[];
  responsibilities: string[];
  benefits: string[];
  sourceName: string;
  sourceUrl: string;
  externalId: string | null;
  postedDate: string | null;
  closingDate: string | null;
  scrapedAt: string;
  lastVerified: string;
  isActive: boolean;
  isVerified: boolean;
  verificationFlags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface JobMatch {
  id: string;
  userId: string;
  jobListingId: string;
  matchScore: number;
  matchingSkills: string[];
  missingRequirements: string[];
  matchReasons: string[];
  eligibilityStatus: 'eligible' | 'partially_eligible' | 'not_eligible' | 'unclear';
  eligibilityNotes: string[];
  isSaved: boolean;
  isDismissed: boolean;
  userRating: number | null;
  calculatedAt: string;
}

export type ApplicationStatus =
  | 'saved'
  | 'preparing'
  | 'awaiting_approval'
  | 'submitted'
  | 'assessment'
  | 'interview'
  | 'offer'
  | 'rejected'
  | 'withdrawn'
  | 'closed';

export interface Application {
  id: string;
  userId: string;
  jobListingId: string | null;
  companyName: string;
  jobTitle: string;
  sourceUrl: string | null;
  status: ApplicationStatus;
  cvVersionId: string | null;
  coverLetterId: string | null;
  supportingDocuments: string[];
  tailoredCvSuggestions: TailoredCVSuggestions | null;
  coverLetterDraft: string | null;
  applicationAnswers: Record<string, string> | null;
  applicationReference: string | null;
  submittedAt: string | null;
  lastUpdatedAt: string | null;
  followUpDate: string | null;
  notes: string | null;
  interviewDates: InterviewDate[];
  createdAt: string;
  updatedAt: string;
}

export interface TailoredCVSuggestions {
  original: string;
  suggested: string;
  changes: Array<{
    section: string;
    type: 'reorder' | 'rephrase' | 'highlight';
    original: string;
    suggested: string;
    reason: string;
  }>;
}

export interface InterviewDate {
  date: string;
  type: string;
  location?: string;
  notes?: string;
  completed: boolean;
}

export type NotificationType =
  | 'new_match'
  | 'closing_soon'
  | 'approval_needed'
  | 'interview_reminder'
  | 'follow_up_reminder'
  | 'status_update'
  | 'system';

export interface Notification {
  id: string;
  userId: string;
  notificationType: NotificationType;
  title: string;
  message: string;
  jobListingId: string | null;
  applicationId: string | null;
  isRead: boolean;
  readAt: string | null;
  deliveryChannel: string[];
  createdAt: string;
}

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface JobSearchFilters {
  query?: string;
  locations?: string[];
  employmentTypes?: string[];
  experienceLevel?: string;
  minSalary?: number;
  workArrangement?: string;
  postedWithinDays?: number;
  page?: number;
  limit?: number;
}

export interface ApplicationFilters {
  status?: ApplicationStatus[];
  dateFrom?: string;
  dateTo?: string;
  sortBy?: 'created' | 'updated' | 'followUp';
  sortOrder?: 'asc' | 'desc';
}

export interface DashboardStats {
  totalApplications: number;
  activeApplications: number;
  interviewsScheduled: number;
  newMatches: number;
  profileCompleteness: number;
  recentActivity: Array<{
    type: string;
    title: string;
    timestamp: string;
  }>;
}
