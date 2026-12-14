import { createClient } from '@supabase/supabase-js';
import { sanitizeSupabaseUrl } from '../utils/supabaseMapper';

const FALLBACK_SUPABASE_URL = 'https://eiatedzladltguqkrrot.supabase.co';
const FALLBACK_SUPABASE_PUBLISHABLE_KEY =
  'sb_publishable_TmTpkHB7c8952ZNrAKsXjw_slZOQIBC';

export const DEMO_JUDGE_EMAIL = 'user@gmail.com';
export const DEMO_JUDGE_PASSWORD = 'user1234';

export function isDemoJudgeEmail(email: string | undefined | null): boolean {
  return (email ?? '').trim().toLowerCase() === DEMO_JUDGE_EMAIL;
}

const supabaseUrl = sanitizeSupabaseUrl(
  import.meta.env.VITE_SUPABASE_URL as string | undefined,
  FALLBACK_SUPABASE_URL
);

const supabasePublishableKey =
  ((import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined) || '').trim() ||
  FALLBACK_SUPABASE_PUBLISHABLE_KEY;

export const supabase = createClient(supabaseUrl, supabasePublishableKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
  },
});
