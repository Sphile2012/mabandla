import { Response } from 'express';
import { supabase } from '../lib/supabase.js';
import { AppError } from '../middleware/errorHandler.js';
import { AuthenticatedRequest, ProfileDetails } from '../types/index.js';
import { mapUser, mapProfile } from './auth.controller.js';
import { calculateProfileCompletion } from '../utils/profile.js';

export async function getProfile(req: AuthenticatedRequest, res: Response) {
  if (!req.user) throw new AppError(401, 'Authentication required');

  const { data: userRow, error: userError } = await supabase
    .from('users')
    .select('*')
    .eq('id', req.user.id)
    .single();

  if (userError || !userRow) {
    throw new AppError(404, 'User not found');
  }

  let { data: profileRow, error: profileError } = await supabase
    .from('job_seeker_profiles')
    .select('*')
    .eq('user_id', req.user.id)
    .maybeSingle();

  if (profileError) {
    throw new AppError(500, `Failed to load profile: ${profileError.message}`);
  }

  if (!profileRow) {
    const { completionPercentage, profileCompleted } = calculateProfileCompletion({ user: mapUser(userRow), profile: null });
    const { data: created, error: createError } = await supabase
      .from('job_seeker_profiles')
      .insert({
        user_id: req.user.id,
        preferred_job_titles: [],
        preferred_industries: [],
        preferred_locations: [],
        employment_type: ['full-time'],
        languages: ['English'],
        currency: 'ZAR',
        work_authorization_sa: false,
        willing_to_relocate: false,
        profile_completed: profileCompleted,
        completion_percentage: completionPercentage
      })
      .select('*')
      .single();
    if (createError) {
      throw new AppError(500, `Failed to create profile: ${createError.message}`);
    }
    profileRow = created;
  } else {
    const mappedProfile = mapProfile(profileRow);
    const mappedUser = mapUser(userRow);
    const { completionPercentage, profileCompleted } = calculateProfileCompletion({ user: mappedUser, profile: mappedProfile });
    if (mappedProfile.completionPercentage !== completionPercentage || mappedProfile.profileCompleted !== profileCompleted) {
      const { data: updatedProfile, error: updateProfileError } = await supabase
        .from('job_seeker_profiles')
        .update({
          completion_percentage: completionPercentage,
          profile_completed: profileCompleted,
          updated_at: new Date().toISOString()
        })
        .eq('user_id', req.user.id)
        .select('*')
        .single();
      if (updateProfileError) {
        throw new AppError(500, `Failed to update profile completion: ${updateProfileError.message}`);
      }
      profileRow = updatedProfile;
    }
  }

  res.json({
    success: true,
    data: {
      user: mapUser(userRow),
      profile: profileRow ? mapProfile(profileRow) : null
    }
  });
}

export async function updateProfile(req: AuthenticatedRequest, res: Response) {
  if (!req.user) throw new AppError(401, 'Authentication required');

  const { fullName, phoneNumber } = req.body || {};
  const updates: Record<string, any> = { updated_at: new Date().toISOString() };

  if (Object.prototype.hasOwnProperty.call(req.body || {}, 'fullName')) {
    if (typeof fullName !== 'string' || fullName.trim().length < 2) {
      throw new AppError(400, 'Full name must be at least 2 characters', 'VALIDATION_ERROR', 'fullName');
    }
    updates.full_name = fullName.trim();
  }
  if (Object.prototype.hasOwnProperty.call(req.body || {}, 'phoneNumber')) {
    if (phoneNumber !== null && typeof phoneNumber !== 'string') {
      throw new AppError(400, 'Phone number must be a string or null', 'VALIDATION_ERROR', 'phoneNumber');
    }
    updates.phone_number = typeof phoneNumber === 'string' && phoneNumber.trim() ? phoneNumber.trim() : null;
  }

  const { data: userRow, error } = await supabase
    .from('users')
    .update(updates)
    .eq('id', req.user.id)
    .select('*')
    .single();

  if (error || !userRow) {
    throw new AppError(500, error?.message || 'Failed to update profile');
  }

  const mappedUser = mapUser(userRow);
  const { data: profileRow } = await supabase
    .from('job_seeker_profiles')
    .select('*')
    .eq('user_id', req.user.id)
    .maybeSingle();

  let finalProfile = profileRow;
  if (profileRow) {
    const mappedProfile = mapProfile(profileRow);
    const { completionPercentage, profileCompleted } = calculateProfileCompletion({ user: mappedUser, profile: mappedProfile });
    const { data: updatedProfile, error: profileUpdateError } = await supabase
      .from('job_seeker_profiles')
      .update({
        completion_percentage: completionPercentage,
        profile_completed: profileCompleted,
        updated_at: new Date().toISOString()
      })
      .eq('user_id', req.user.id)
      .select('*')
      .single();
    if (profileUpdateError) {
      throw new AppError(500, profileUpdateError.message);
    }
    finalProfile = updatedProfile;
  }

  res.json({
    success: true,
    data: {
      user: mappedUser,
      profile: finalProfile ? mapProfile(finalProfile) : null
    },
    message: 'Profile updated successfully'
  });
}

export async function upsertPreferences(req: AuthenticatedRequest, res: Response) {
  if (!req.user) throw new AppError(401, 'Authentication required');

  const body = req.body || {};
  const dbUpdates: Record<string, any> = { updated_at: new Date().toISOString() };

  if (Object.prototype.hasOwnProperty.call(body, 'profileDetails')) {
    dbUpdates.profile_details = normalizeProfileDetails(body.profileDetails);
  }

  const stringArrayFields = new Set([
    'preferredJobTitles',
    'preferredIndustries',
    'preferredLocations',
    'employmentType',
    'languages'
  ]);
  const nullableStringFields = new Set(['workArrangement', 'experienceLevel', 'availabilityDate', 'currency']);
  const nullableNumberFields = new Set(['minSalary', 'maxSalary', 'yearsOfExperience']);
  const booleanFields = new Set(['workAuthorizationSa', 'willingToRelocate']);

  const map: Array<[string, string]> = [
    ['preferredJobTitles', 'preferred_job_titles'],
    ['preferredIndustries', 'preferred_industries'],
    ['preferredLocations', 'preferred_locations'],
    ['workArrangement', 'work_arrangement'],
    ['employmentType', 'employment_type'],
    ['minSalary', 'min_salary'],
    ['maxSalary', 'max_salary'],
    ['currency', 'currency'],
    ['experienceLevel', 'experience_level'],
    ['yearsOfExperience', 'years_of_experience'],
    ['languages', 'languages'],
    ['availabilityDate', 'availability_date'],
    ['workAuthorizationSa', 'work_authorization_sa'],
    ['willingToRelocate', 'willing_to_relocate']
  ];

  for (const [from, to] of map) {
    if (!Object.prototype.hasOwnProperty.call(body, from)) continue;
    const value = body[from];
    if (stringArrayFields.has(from)) {
      if (!Array.isArray(value) || value.some((v) => typeof v !== 'string')) {
        throw new AppError(400, `${from} must be an array of strings`, 'VALIDATION_ERROR', from);
      }
      dbUpdates[to] = value.map((v) => v.trim()).filter(Boolean);
      continue;
    }
    if (nullableStringFields.has(from)) {
      if (value !== null && typeof value !== 'string') {
        throw new AppError(400, `${from} must be a string or null`, 'VALIDATION_ERROR', from);
      }
      dbUpdates[to] = typeof value === 'string' && value.trim() ? value.trim() : null;
      continue;
    }
    if (nullableNumberFields.has(from)) {
      if (value !== null && typeof value !== 'number') {
        throw new AppError(400, `${from} must be a number or null`, 'VALIDATION_ERROR', from);
      }
      dbUpdates[to] = value;
      continue;
    }
    if (booleanFields.has(from)) {
      if (typeof value !== 'boolean') {
        throw new AppError(400, `${from} must be a boolean`, 'VALIDATION_ERROR', from);
      }
      dbUpdates[to] = value;
      continue;
    }
    dbUpdates[to] = value;
  }

  const { data: userRow, error: userError } = await supabase
    .from('users')
    .select('*')
    .eq('id', req.user.id)
    .single();
  if (userError || !userRow) {
    throw new AppError(404, 'User not found');
  }

  // Upsert profile row
  const { data: existing, error: findError } = await supabase
    .from('job_seeker_profiles')
    .select('*')
    .eq('user_id', req.user.id)
    .maybeSingle();

  if (findError) {
    throw new AppError(500, `Failed to load profile: ${findError.message}`);
  }

  let profileRow;
  if (existing) {
    const mergedProfile = mapProfile({ ...existing, ...dbUpdates, user_id: req.user.id });
    const completion = calculateProfileCompletion({ user: mapUser(userRow), profile: mergedProfile });
    const { data, error } = await supabase
      .from('job_seeker_profiles')
      .update({ ...dbUpdates, ...{ completion_percentage: completion.completionPercentage, profile_completed: completion.profileCompleted } })
      .eq('user_id', req.user.id)
      .select('*')
      .single();
    if (error) throw new AppError(500, error.message);
    profileRow = data;
  } else {
    const baseRow = {
      user_id: req.user.id,
      preferred_job_titles: [],
      preferred_industries: [],
      preferred_locations: [],
      employment_type: ['full-time'],
      languages: ['English'],
      profile_details: {},
      currency: 'ZAR',
      work_authorization_sa: false,
      willing_to_relocate: false,
      profile_completed: false,
      completion_percentage: 0,
      ...dbUpdates
    };
    const completion = calculateProfileCompletion({ user: mapUser(userRow), profile: mapProfile(baseRow as any) });
    const { data, error } = await supabase
      .from('job_seeker_profiles')
      .insert({ ...baseRow, completion_percentage: completion.completionPercentage, profile_completed: completion.profileCompleted })
      .select('*')
      .single();
    if (error) throw new AppError(500, error.message);
    profileRow = data;
  }

  function normalizeProfileDetails(value: unknown): ProfileDetails {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw new AppError(400, 'Profile details must be an object', 'VALIDATION_ERROR', 'profileDetails');
    }
    const input = value as Record<string, unknown>;
    const details: ProfileDetails = {};
    for (const key of ['location', 'country', 'province', 'city', 'postalCode', 'linkedIn', 'portfolio', 'profilePhotoUrl', 'summary'] as const) {
      const field = input[key];
      if (field !== undefined && typeof field !== 'string') {
        throw new AppError(400, `${key} must be a string`, 'VALIDATION_ERROR', key);
      }
      if (typeof field === 'string') {
        const limit = key === 'summary' ? 2000 : ['country', 'province', 'city', 'postalCode'].includes(key) ? 100 : 500;
        details[key] = field.trim().slice(0, limit);
      }
    }
    if (input.profileVisibility !== undefined) {
      if (typeof input.profileVisibility !== 'string'
        || !['private', 'public', 'hidden_from_employer'].includes(input.profileVisibility)) {
        throw new AppError(400, 'Profile visibility must be private, public, or hidden_from_employer', 'VALIDATION_ERROR', 'profileVisibility');
      }
      details.profileVisibility = input.profileVisibility as ProfileDetails['profileVisibility'];
    }
    for (const key of ['skills', 'qualifications', 'certifications', 'references'] as const) {
      const field = input[key];
      if (field !== undefined && (!Array.isArray(field) || field.some((item) => typeof item !== 'string'))) {
        throw new AppError(400, `${key} must be an array of strings`, 'VALIDATION_ERROR', key);
      }
      if (Array.isArray(field)) details[key] = field.map((item) => item.trim().slice(0, 300)).filter(Boolean).slice(0, 50);
    }
    for (const key of ['workExperience', 'education'] as const) {
      const field = input[key];
      if (field === undefined) continue;
      if (!Array.isArray(field) || field.some((item) => !item || typeof item !== 'object' || Array.isArray(item))) {
        throw new AppError(400, `${key} must be an array of objects`, 'VALIDATION_ERROR', key);
      }
      if (key === 'workExperience') {
        details.workExperience = field.slice(0, 30).map((item) => {
          const entry = item as Record<string, unknown>;
          if (typeof entry.jobTitle !== 'string' || typeof entry.companyName !== 'string'
            || typeof entry.startDate !== 'string' || typeof entry.isCurrent !== 'boolean') {
            throw new AppError(400, 'Each work experience entry needs a title, company, start date, and current-role value', 'VALIDATION_ERROR', key);
          }
          if (entry.achievements !== undefined && (!Array.isArray(entry.achievements)
            || entry.achievements.some((achievement) => typeof achievement !== 'string'))) {
            throw new AppError(400, 'Work experience achievements must be strings', 'VALIDATION_ERROR', key);
          }
          return {
            jobTitle: entry.jobTitle.trim().slice(0, 200),
            companyName: entry.companyName.trim().slice(0, 200),
            startDate: entry.startDate.trim().slice(0, 80),
            isCurrent: entry.isCurrent,
            ...(typeof entry.endDate === 'string' ? { endDate: entry.endDate.trim().slice(0, 80) } : {}),
            ...(typeof entry.location === 'string' ? { location: entry.location.trim().slice(0, 200) } : {}),
            ...(typeof entry.description === 'string' ? { description: entry.description.trim().slice(0, 1200) } : {}),
            achievements: Array.isArray(entry.achievements)
              ? entry.achievements.map((achievement) => (achievement as string).trim().slice(0, 300)).slice(0, 20)
              : []
          };
        });
      } else {
        details.education = field.slice(0, 30).map((item) => {
          const entry = item as Record<string, unknown>;
          if (typeof entry.institutionName !== 'string' || typeof entry.degreeType !== 'string'
            || typeof entry.fieldOfStudy !== 'string') {
            throw new AppError(400, 'Each education entry needs an institution, qualification, and field of study', 'VALIDATION_ERROR', key);
          }
          return {
            institutionName: entry.institutionName.trim().slice(0, 200),
            degreeType: entry.degreeType.trim().slice(0, 200),
            fieldOfStudy: entry.fieldOfStudy.trim().slice(0, 200),
            ...(typeof entry.location === 'string' ? { location: entry.location.trim().slice(0, 200) } : {}),
            ...(typeof entry.startDate === 'string' ? { startDate: entry.startDate.trim().slice(0, 80) } : {}),
            ...(typeof entry.endDate === 'string' ? { endDate: entry.endDate.trim().slice(0, 80) } : {}),
            ...(typeof entry.grade === 'string' ? { grade: entry.grade.trim().slice(0, 80) } : {})
          };
        });
      }
    }
    return details;
  }

  res.json({
    success: true,
    data: { profile: mapProfile(profileRow) },
    message: 'Preferences updated successfully'
  });
}
