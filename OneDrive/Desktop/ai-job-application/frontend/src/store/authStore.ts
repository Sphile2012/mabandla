import { create } from 'zustand';
import type { JobSeekerProfile, User } from '../types';
import * as authService from '../services/authService';

interface AuthState {
  token: string | null;
  user: User | null;
  profile: JobSeekerProfile | null;
  loading: boolean;
  error: string | null;
  initialized: boolean;
  initialize: () => Promise<void>;
  login: (email: string, password: string) => Promise<string | undefined>;
  register: (email: string, password: string, fullName: string, role?: 'jobseeker' | 'employer') => Promise<{ message?: string; emailConfirmationRequired?: boolean }>;
  logout: () => Promise<void>;
  refreshMe: () => Promise<void>;
  setProfile: (profile: JobSeekerProfile | null) => void;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  token: localStorage.getItem('auth_token'),
  user: null,
  profile: null,
  loading: false,
  error: null,
  initialized: false,

  initialize: async () => {
    const token = localStorage.getItem('auth_token');
    if (!token) {
      set({ initialized: true, token: null, user: null, profile: null });
      return;
    }
    try {
      const res = await authService.getMe();
      if (res.success && res.data) {
        set({ token, user: res.data.user, profile: res.data.profile, initialized: true, error: null });
      } else {
        localStorage.removeItem('auth_token');
        set({ token: null, user: null, profile: null, initialized: true });
      }
    } catch {
      localStorage.removeItem('auth_token');
      set({ token: null, user: null, profile: null, initialized: true });
    }
  },

  login: async (email, password) => {
    set({ loading: true, error: null });
    try {
      const res = await authService.login({ email, password });
      if (!res.success || !res.data) throw new Error(res.error || 'Login failed');
      localStorage.setItem('auth_token', res.data.token);
      set({ token: res.data.token, user: res.data.user, loading: false });
      await get().refreshMe();
      return res.message;
    } catch (e: any) {
      const message = e?.response?.data?.error || e?.message || 'Login failed';
      set({ loading: false, error: message });
      throw new Error(message);
    }
  },

  register: async (email, password, fullName, role = 'jobseeker') => {
    set({ loading: true, error: null });
    try {
      const res = await authService.register({ email, password, fullName, role });
      if (!res.success || !res.data) throw new Error(res.error || 'Registration failed');
      localStorage.setItem('auth_token', res.data.token);
      set({ token: res.data.token, user: res.data.user, loading: false });
      await get().refreshMe();
      return { message: res.message, emailConfirmationRequired: res.data.emailConfirmationRequired };
    } catch (e: any) {
      const message = e?.response?.data?.error || e?.message || 'Registration failed';
      set({ loading: false, error: message });
      throw new Error(message);
    }
  },

  logout: async () => {
    try {
      if (get().token) await authService.logout();
    } catch {
      // ignore
    } finally {
      localStorage.removeItem('auth_token');
      set({ token: null, user: null, profile: null, error: null });
    }
  },

  refreshMe: async () => {
    if (!localStorage.getItem('auth_token')) return;
    try {
      const res = await authService.getMe();
      if (res.success && res.data) {
        set({ user: res.data.user, profile: res.data.profile });
      }
    } catch {
      // ignore; interceptor/state will handle invalid token cases
    }
  },

  setProfile: (profile) => set({ profile }),
  clearError: () => set({ error: null })
}));
