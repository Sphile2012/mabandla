import { createClient, SupabaseClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';

dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)) });

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY;
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || '';

function missingClient(name: string, requiredKeys: string): SupabaseClient {
  return new Proxy({} as SupabaseClient, {
    get() {
      throw new Error(`${name} is not configured. Set SUPABASE_URL and ${requiredKeys} in backend/.env.`);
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
  : missingClient('Supabase service client', 'SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_SERVICE_KEY)');

// Create Supabase client with anon key for client-like operations
export const supabaseAnon: SupabaseClient = supabaseUrl && supabaseAnonKey
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    })
  : missingClient('Supabase anon client', 'SUPABASE_ANON_KEY');

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseServiceKey);
export default supabase;
