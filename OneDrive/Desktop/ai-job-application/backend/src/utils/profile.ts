import { User, JobSeekerProfile } from '../types/index.js';

interface CompletionInput {
  user?: Partial<Pick<User, 'fullName' | 'phoneNumber' | 'email'>> | null;
  profile?: Partial<JobSeekerProfile> | null;
}

function hasText(value: unknown): boolean {
  return typeof value === 'string' && value.trim().length > 0;
}

function hasItems(value: unknown): boolean {
  return Array.isArray(value) && value.filter((v) => typeof v === 'string' && v.trim().length > 0).length > 0;
}

export function calculateProfileCompletion(input: CompletionInput): { completionPercentage: number; profileCompleted: boolean } {
  const user = input.user || null;
  const profile = input.profile || null;

  const checks: Array<[boolean, number]> = [
    [hasText(user?.fullName), 12],
    [hasText(user?.phoneNumber), 5],
    [hasText(profile?.profileDetails?.location), 5],
    [hasText(profile?.profileDetails?.summary), 8],
    [hasItems(profile?.profileDetails?.workExperience), 15],
    [hasItems(profile?.profileDetails?.education), 12],
    [hasItems(profile?.profileDetails?.skills), 10],
    [hasItems(profile?.preferredJobTitles), 10],
    [hasItems(profile?.preferredLocations), 8],
    [hasItems(profile?.preferredIndustries), 3],
    [hasText(profile?.experienceLevel), 4],
    [hasText(profile?.workArrangement), 4],
    [hasItems(profile?.employmentType), 2],
    [hasItems(profile?.languages), 1],
    [typeof profile?.workAuthorizationSa === 'boolean', 1],
  ];

  // Normalize to 100 in case of rounding adjustments
  const totalWeight = checks.reduce((sum, [, w]) => sum + w, 0);
  const earned = checks.reduce((sum, [ok, w]) => sum + (ok ? w : 0), 0);
  const completionPercentage = totalWeight > 0 ? Math.round((earned / totalWeight) * 100) : 0;
  const profileCompleted = completionPercentage >= 80
    && hasText(user?.fullName)
    && hasItems(profile?.preferredJobTitles)
    && hasItems(profile?.preferredLocations)
    && hasText(profile?.experienceLevel);

  return { completionPercentage, profileCompleted };
}
