import { createClient } from '@supabase/supabase-js';
import { env } from '@/app/env';

/**
 * The only Supabase client in the app. Everything that talks to the network goes through
 * src/data; features and domain code never import supabase-js directly.
 */
export const supabase = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    // Email OTP only: no redirect-based flows to detect.
    detectSessionInUrl: false,
  },
});
