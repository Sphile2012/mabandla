import api from '../lib/api';
import type { ApiResponse, JobSeekerProfile, User } from '../types';
import { isFrontendSupabaseConfigured, supabase } from '../lib/supabase';

export interface AuthPayload {
  user: User;
  token: string;
  expiresIn: string;
  emailConfirmationRequired?: boolean;
}

export async function register(payload: { email: string; password: string; fullName: string }) {
  const res = await api.post<ApiResponse<AuthPayload>>('/api/auth/register', payload);
  return res.data;
}

export async function login(payload: { email: string; password: string }) {
  const res = await api.post<ApiResponse<AuthPayload>>('/api/auth/login', payload);
  return res.data;
}

export async function getMe() {
  const res = await api.get<ApiResponse<{ user: User; profile: JobSeekerProfile | null }>>('/api/auth/me');
  return res.data;
}

export async function logout() {
  const res = await api.post<ApiResponse>('/api/auth/logout');
  return res.data;
}

export async function updateProfile(payload: { fullName?: string; phoneNumber?: string | null }) {
  const res = await api.put<ApiResponse<{ user: User; profile?: JobSeekerProfile | null }>>('/api/profile', payload);
  return res.data;
}

export async function updatePreferences(payload: Partial<JobSeekerProfile>) {
  const res = await api.put<ApiResponse<{ profile: JobSeekerProfile }>>('/api/profile/preferences', payload);
  return res.data;
}

export async function forgotPassword(email: string) {
  const res = await api.post<ApiResponse>('/api/auth/forgot-password', { email });
  return res.data;
}

export async function resetPassword(payload: { password: string; accessToken: string }) {
  const res = await api.post<ApiResponse>('/api/auth/reset-password', payload);
  return res.data;
}

export async function resendConfirmation(email: string) {
  const res = await api.post<ApiResponse>('/api/auth/resend-confirmation', { email });
  return res.data;
}

async function ensureSocialProviderEnabled(provider: 'google' | 'linkedin_oidc', label: string) {
  const settingsUrl = `${import.meta.env.VITE_SUPABASE_URL as string}/auth/v1/settings`;
  try {
    const response = await fetch(settingsUrl);
    if (!response.ok) return;
    const settings = await response.json();
    if (settings?.external?.[provider] === false || settings?.external?.[provider] === null) {
      throw new Error(`${label} sign-in is not enabled in Supabase. Enable the provider and add its OAuth credentials.`);
    }
  } catch (error) {
    if (error instanceof Error && error.message.startsWith(`${label} sign-in is not enabled`)) throw error;
  }
}

export async function signInWithGoogle() {
  if (!isFrontendSupabaseConfigured || !supabase) {
    throw new Error('Google sign-in is not configured. Add the Supabase URL and anon key.');
  }

  await ensureSocialProviderEnabled('google', 'Google');

  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: `${window.location.origin}/auth/callback`
    }
  });
  if (error) throw error;
}

export async function signInWithLinkedIn() {
  if (!isFrontendSupabaseConfigured || !supabase) {
    throw new Error('LinkedIn sign-in is not configured. Add the Supabase URL and anon key.');
  }
  await ensureSocialProviderEnabled('linkedin_oidc', 'LinkedIn');
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'linkedin_oidc',
    options: {
      redirectTo: `${window.location.origin}/auth/callback`
    }
  });
  if (error) throw error;
}

export async function exchangeOAuthSession(accessToken: string) {
  const res = await api.post<ApiResponse<AuthPayload>>('/api/auth/oauth', { accessToken });
  return res.data;
}
