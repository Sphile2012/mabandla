import { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { supabase, supabaseAnon } from '../lib/supabase.js';
import { AppError } from '../middleware/errorHandler.js';
import { AuthenticatedRequest, User, JobSeekerProfile } from '../types/index.js';
import { calculateProfileCompletion } from '../utils/profile.js';

function requireJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new AppError(500, 'JWT_SECRET is not configured');
  }
  return secret;
}

function signToken(user: { id: string; email: string; role?: string }) {
  const secret = requireJwtSecret();
  const expiresIn = process.env.JWT_EXPIRES_IN || '7d';
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    secret,
    { expiresIn } as jwt.SignOptions
  );
}

function mapUser(row: any): User {
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name ?? null,
    phoneNumber: row.phone_number ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    lastLogin: row.last_login ?? null,
    isActive: row.is_active ?? true,
    accountType: row.account_type ?? 'free',
    role: row.role ?? 'jobseeker'
  };
}

function mapProfile(row: any): JobSeekerProfile {
  return {
    id: row.id,
    userId: row.user_id,
    preferredJobTitles: row.preferred_job_titles ?? [],
    preferredIndustries: row.preferred_industries ?? [],
    preferredLocations: row.preferred_locations ?? [],
    profileDetails: row.profile_details ?? {},
    workArrangement: row.work_arrangement ?? null,
    employmentType: row.employment_type ?? [],
    minSalary: row.min_salary ?? null,
    maxSalary: row.max_salary ?? null,
    currency: row.currency ?? 'ZAR',
    experienceLevel: row.experience_level ?? null,
    yearsOfExperience: row.years_of_experience ?? null,
    languages: row.languages ?? ['English'],
    availabilityDate: row.availability_date ?? null,
    workAuthorizationSa: row.work_authorization_sa ?? false,
    willingToRelocate: row.willing_to_relocate ?? false,
    profileCompleted: row.profile_completed ?? false,
    completionPercentage: row.completion_percentage ?? 0,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

async function findUserIdByEmail(email: string): Promise<string | null> {
  const { data: userRecord, error: userRecordError } = await supabase
    .from('users')
    .select('id')
    .eq('email', email)
    .maybeSingle();

  if (userRecordError) {
    throw new AppError(500, `Failed to locate account: ${userRecordError.message}`);
  }
  if (userRecord) return userRecord.id;

  for (let page = 1; ; page += 1) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) {
      throw new AppError(500, `Failed to locate account: ${error.message}`);
    }

    const authUser = data.users.find((user) => normalizeEmail(user.email || '') === email);
    if (authUser) return authUser.id;
    if (data.users.length < 1000) return null;
  }
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function sanitizeName(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim().replace(/\s+/g, ' ');
  return trimmed.length ? trimmed : null;
}

async function ensureUserAndProfile(
  authUser: { id: string; email?: string | null },
  fullName?: string | null,
  phoneNumber?: string | null,
  newUserRole: 'jobseeker' | 'employer' = 'jobseeker'
) {
  const email = authUser.email || '';
  const now = new Date().toISOString();
  const safeFullName = sanitizeName(fullName);
  const safePhone = typeof phoneNumber === 'string' && phoneNumber.trim() ? phoneNumber.trim() : null;

  const { data: existingUser, error: fetchError } = await supabase
    .from('users')
    .select('*')
    .eq('id', authUser.id)
    .maybeSingle();

  if (fetchError) {
    throw new AppError(500, `Failed to fetch user record: ${fetchError.message}`);
  }

  let userRow = existingUser;
  if (!userRow) {
    const { data: inserted, error: insertError } = await supabase
      .from('users')
      .insert({
        id: authUser.id,
        email,
        full_name: safeFullName,
        phone_number: safePhone,
        created_at: now,
        updated_at: now,
        last_login: now,
        is_active: true,
        account_type: 'free',
        role: newUserRole
      })
      .select('*')
      .single();

    if (insertError) {
      throw new AppError(500, `Failed to create user record: ${insertError.message}`);
    }
    userRow = inserted;
  } else {
    const { data: updated, error: updateError } = await supabase
      .from('users')
      .update({
        email: email || userRow.email,
        full_name: safeFullName ?? userRow.full_name,
        phone_number: safePhone ?? userRow.phone_number,
        last_login: now,
        updated_at: now
      })
      .eq('id', authUser.id)
      .select('*')
      .single();

    if (updateError) {
      throw new AppError(500, `Failed to update user record: ${updateError.message}`);
    }
    userRow = updated;
  }

  let { data: profileRow, error: profileError } = await supabase
    .from('job_seeker_profiles')
    .select('*')
    .eq('user_id', authUser.id)
    .maybeSingle();

  if (profileError) {
    throw new AppError(500, `Failed to fetch profile: ${profileError.message}`);
  }

  if (!profileRow) {
    const initialCompletion = calculateProfileCompletion({ user: mapUser(userRow), profile: null });
    const { data: createdProfile, error: createProfileError } = await supabase
      .from('job_seeker_profiles')
      .insert({
        user_id: authUser.id,
        preferred_job_titles: [],
        preferred_industries: [],
        preferred_locations: [],
        employment_type: ['full-time'],
        languages: ['English'],
        currency: 'ZAR',
        work_authorization_sa: false,
        willing_to_relocate: false,
        profile_completed: initialCompletion.profileCompleted,
        completion_percentage: initialCompletion.completionPercentage
      })
      .select('*')
      .single();

    if (createProfileError) {
      throw new AppError(500, `Failed to create profile: ${createProfileError.message}`);
    }
    profileRow = createdProfile;
  } else {
    const completion = calculateProfileCompletion({ user: mapUser(userRow), profile: mapProfile(profileRow) });
    if (profileRow.completion_percentage !== completion.completionPercentage || profileRow.profile_completed !== completion.profileCompleted) {
      const { data: updatedProfile, error: completionError } = await supabase
        .from('job_seeker_profiles')
        .update({
          completion_percentage: completion.completionPercentage,
          profile_completed: completion.profileCompleted,
          updated_at: now
        })
        .eq('user_id', authUser.id)
        .select('*')
        .single();
      if (completionError) {
        throw new AppError(500, `Failed to update profile completion: ${completionError.message}`);
      }
      profileRow = updatedProfile;
    }
  }

  return { userRow, profileRow };
}

export async function register(req: Request, res: Response) {
  const { email, password, fullName, phoneNumber } = req.body || {};
  const requestedRole = req.body?.role;
  if (requestedRole !== undefined && requestedRole !== 'jobseeker' && requestedRole !== 'employer') {
    throw new AppError(400, 'Choose a valid account type', 'VALIDATION_ERROR', 'role');
  }

  if (!email || typeof email !== 'string' || !isValidEmail(email)) {
    throw new AppError(400, 'A valid email address is required', 'VALIDATION_ERROR', 'email');
  }
  if (!password || typeof password !== 'string') {
    throw new AppError(400, 'Password must be at least 8 characters, or use a 6-digit PIN', 'VALIDATION_ERROR', 'password');
  }
  if (password.length !== 6 && password.length < 8) {
    throw new AppError(400, 'Password must be at least 8 characters, or use a 6-digit PIN', 'VALIDATION_ERROR', 'password');
  }
  if (password.length === 6 && !/^\d{6}$/.test(password)) {
    throw new AppError(400, 'A 6-character PIN must contain only digits', 'VALIDATION_ERROR', 'password');
  }
  const normalizedName = sanitizeName(fullName);
  if (!normalizedName || normalizedName.length < 2) {
    throw new AppError(400, 'Full name is required', 'VALIDATION_ERROR', 'fullName');
  }

  const normalizedEmail = normalizeEmail(email);
  const normalizedPhone = typeof phoneNumber === 'string' && phoneNumber.trim() ? phoneNumber.trim() : null;

  const { data: created, error: createError } = await supabase.auth.admin.createUser({
    email: normalizedEmail,
    password,
    email_confirm: true,
    user_metadata: {
      full_name: normalizedName,
      phone_number: normalizedPhone
    }
  });

  if (createError || !created.user) {
    const message = createError?.message || 'Failed to create account';
    const status = /already|exists|registered/i.test(message) ? 409 : 400;
    throw new AppError(status, message);
  }

  const { userRow } = await ensureUserAndProfile(
    created.user,
    normalizedName,
    normalizedPhone,
    requestedRole === 'employer' ? 'employer' : 'jobseeker'
  );
  const user = mapUser(userRow);
  const token = signToken({ id: user.id, email: user.email, role: user.role });

  res.status(201).json({
    success: true,
    data: {
      user,
      token,
      expiresIn: process.env.JWT_EXPIRES_IN || '7d',
      emailConfirmationRequired: false
    },
    message: 'Account created successfully.'
  });
}

export async function login(req: Request, res: Response) {
  const { email, password } = req.body || {};

  if (!email || typeof email !== 'string' || !isValidEmail(email)) {
    throw new AppError(400, 'A valid email address is required', 'VALIDATION_ERROR', 'email');
  }
  if (!password || typeof password !== 'string') {
    throw new AppError(400, 'Password is required', 'VALIDATION_ERROR', 'password');
  }

  const normalizedEmail = normalizeEmail(email);
  let { data, error } = await supabaseAnon.auth.signInWithPassword({
    email: normalizedEmail,
    password
  });

  if (error && /email not confirmed/i.test(error.message)) {
    const userId = await findUserIdByEmail(normalizedEmail);
    if (!userId) {
      throw new AppError(401, 'Invalid email or password');
    }

    // Supabase only returns this error after validating the supplied password.
    const { error: confirmError } = await supabase.auth.admin.updateUserById(userId, {
      email_confirm: true
    });
    if (confirmError) {
      throw new AppError(500, `Failed to activate account: ${confirmError.message}`);
    }

    const retry = await supabaseAnon.auth.signInWithPassword({
      email: normalizedEmail,
      password
    });
    data = retry.data;
    error = retry.error;
  }

  if (error || !data.user) {
    const msg = error?.message || 'Invalid email or password';
    if (/email not confirmed/i.test(msg)) {
      throw new AppError(403, 'Unable to activate this account. Please contact support.', 'EMAIL_NOT_CONFIRMED');
    }
    if (/invalid login credentials/i.test(msg)) {
      throw new AppError(401, 'Invalid email or password');
    }
    throw new AppError(401, msg);
  }

  const { userRow } = await ensureUserAndProfile(data.user);
  const user = mapUser(userRow);
  const token = signToken({ id: user.id, email: user.email, role: user.role });

  res.json({
    success: true,
    data: {
      user,
      token,
      expiresIn: process.env.JWT_EXPIRES_IN || '7d',
      emailConfirmationRequired: false,
      supabaseSession: data.session
        ? {
            accessToken: data.session.access_token,
            refreshToken: data.session.refresh_token,
            expiresAt: data.session.expires_at
          }
        : null
    },
    message: 'Logged in successfully'
  });
}

export async function oauthGoogle(req: Request, res: Response) {
  const accessToken = typeof req.body?.accessToken === 'string' ? req.body.accessToken.trim() : '';
  if (!accessToken) throw new AppError(400, 'Supabase social session token is required');

  const { data, error } = await supabaseAnon.auth.getUser(accessToken);
  if (error || !data.user) throw new AppError(401, 'Invalid Supabase social session');
  const linkedProviders = data.user.app_metadata?.providers;
  if (data.user.app_metadata?.provider !== 'google'
    && (!Array.isArray(linkedProviders) || !linkedProviders.includes('google'))) {
    throw new AppError(403, 'Only Google sign-in is supported.');
  }

  const fullName = sanitizeName(data.user.user_metadata?.full_name || data.user.user_metadata?.name);
  const { userRow } = await ensureUserAndProfile(data.user, fullName);
  const user = mapUser(userRow);
  const token = signToken({ id: user.id, email: user.email, role: user.role });

  res.json({
    success: true,
    data: {
      user,
      token,
      expiresIn: process.env.JWT_EXPIRES_IN || '7d',
      emailConfirmationRequired: false
    },
    message: 'Signed in with your social account successfully.'
  });
}

export async function logout(_req: AuthenticatedRequest, res: Response) {
  // Stateless JWT - client should discard token. Supabase session revocation can be added later.
  res.json({ success: true, message: 'Logged out successfully' });
}

export async function me(req: AuthenticatedRequest, res: Response) {
  if (!req.user) {
    throw new AppError(401, 'Authentication required');
  }

  const { userRow, profileRow } = await ensureUserAndProfile({ id: req.user.id, email: req.user.email });

  res.json({
    success: true,
    data: {
      user: mapUser(userRow),
      profile: profileRow ? mapProfile(profileRow) : null
    }
  });
}

export async function forgotPassword(req: Request, res: Response) {
  const { email } = req.body || {};
  if (!email || typeof email !== 'string' || !isValidEmail(email)) {
    throw new AppError(400, 'A valid email address is required', 'VALIDATION_ERROR', 'email');
  }

  const redirectTo = process.env.PASSWORD_RESET_REDIRECT_URL || `${process.env.FRONTEND_URL || 'http://localhost:5173'}/reset-password`;
  const { error } = await supabaseAnon.auth.resetPasswordForEmail(normalizeEmail(email), { redirectTo });

  if (error) {
    // Avoid leaking account existence; only surface obvious config errors in dev logs.
    throw new AppError(400, 'Unable to process password reset request at this time. Please try again later.');
  }

  res.json({
    success: true,
    message: 'If an account exists for that email, a password reset link has been sent.'
  });
}

export async function resetPassword(req: Request, res: Response) {
  const { password, accessToken } = req.body || {};

  if (
    !password ||
    typeof password !== 'string' ||
    (password.length < 8 && !/^\d{6}$/.test(password))
  ) {
    throw new AppError(400, 'Password must be at least 8 characters, or a 6-digit PIN', 'VALIDATION_ERROR', 'password');
  }
  if (!accessToken || typeof accessToken !== 'string') {
    throw new AppError(400, 'A valid recovery session token is required. Please use the password reset link from your email.', 'VALIDATION_ERROR', 'accessToken');
  }

  const { data: userData, error: userError } = await supabase.auth.getUser(accessToken);
  if (userError || !userData.user) {
    throw new AppError(401, 'Recovery link is invalid or has expired. Please request a new password reset email.');
  }

  const { error: updateError } = await supabase.auth.admin.updateUserById(userData.user.id, { password });
  if (updateError) {
    throw new AppError(400, updateError.message || 'Failed to reset password');
  }

  res.json({
    success: true,
    message: 'Password reset successfully. You can now log in with your new password.'
  });
}

export async function resendConfirmation(req: Request, res: Response) {
  const { email } = req.body || {};
  if (!email || typeof email !== 'string' || !isValidEmail(email)) {
    throw new AppError(400, 'A valid email address is required', 'VALIDATION_ERROR', 'email');
  }

  const normalizedEmail = normalizeEmail(email);
  const emailRedirectTo = process.env.EMAIL_CONFIRM_REDIRECT_URL || `${process.env.FRONTEND_URL || 'http://localhost:5173'}/auth/callback`;
  const { error } = await supabaseAnon.auth.resend({
    type: 'signup',
    email: normalizedEmail,
    options: { emailRedirectTo }
  });

  if (error) {
    // Supabase may rate-limit or reject; keep response actionable but not leaky.
    throw new AppError(400, error.message || 'Unable to resend confirmation email right now. Please try again later.');
  }

  res.json({
    success: true,
    message: 'If your account requires confirmation, a new confirmation email has been sent.'
  });
}

export { mapUser, mapProfile };
