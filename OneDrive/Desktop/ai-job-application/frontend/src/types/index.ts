// User and Authentication Types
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

export interface AuthResponse {
  user: User;
  token: string;
  expiresIn: string;
}

// Job Seeker Profile Types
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

// Document Types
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

// Work Experience Types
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

// Education Types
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

// Skills Types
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

// Job Listing Types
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

// Job Match Types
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
  jobListing?: JobListing;
}

// Application Types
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
  jobListing?: JobListing;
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

// Notification Types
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

// API Response Types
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

// Form Types
export interface LoginForm {
  email: string;
  password: string;
}

export interface RegisterForm {
  email: string;
  password: string;
  fullName: string;
  acceptTerms: boolean;
}

export interface ProfilePreferencesForm {
  preferredJobTitles: string[];
  preferredIndustries: string[];
  preferredLocations: string[];
  workArrangement: 'remote' | 'on-site' | 'hybrid' | 'flexible';
  employmentType: string[];
  minSalary?: number;
  maxSalary?: number;
  experienceLevel: 'entry' | 'junior' | 'intermediate' | 'senior' | 'executive';
  languages: string[];
  availabilityDate?: string;
  workAuthorizationSa: boolean;
  willingToRelocate: boolean;
}

// Filter Types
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

// Statistics Types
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

// Error Types
export interface ApiError {
  message: string;
  code?: string;
  field?: string;
  details?: Record<string, any>;
}
