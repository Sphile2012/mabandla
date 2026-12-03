import { createClient, SupabaseClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_KEY;
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || '';

function missingClient(name: string): SupabaseClient {
  return new Proxy({} as SupabaseClient, {
    get() {
      throw new Error(`${name} is not configured. Set SUPABASE_URL and the required Supabase key in backend/.env.`);
    }
  });
}

// Create Supabase client with service role key for backend operations
export const supabase: SupabaseClient = supabaseUrl && supabaseServiceKey
  ? createClient(supabaseUrl, supabaseServiceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    })
  : missingClient('Supabase service client');

// Create Supabase client with anon key for client-like operations
export const supabaseAnon: SupabaseClient = supabaseUrl && supabaseAnonKey
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        autoRefreshToken: true,
        persistSession: true
      }
    })
  : missingClient('Supabase anon client');

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseServiceKey);
export default supabase;
