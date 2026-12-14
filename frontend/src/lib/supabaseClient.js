import { createClient } from "@supabase/supabase-js";
import { sanitizeSupabaseUrl } from "../utils/supabaseMapper";
const FALLBACK_SUPABASE_URL = "https://eiatedzladltguqkrrot.supabase.co";
const FALLBACK_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_TmTpkHB7c8952ZNrAKsXjw_slZOQIBC";
const DEMO_JUDGE_EMAIL = "user@gmail.com";
const DEMO_JUDGE_PASSWORD = "user1234";
function isDemoJudgeEmail(email) {
  return (email ?? "").trim().toLowerCase() === DEMO_JUDGE_EMAIL;
}
const supabaseUrl = sanitizeSupabaseUrl(
  import.meta.env.VITE_SUPABASE_URL,
  FALLBACK_SUPABASE_URL
);
const supabasePublishableKey = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || "").trim() || FALLBACK_SUPABASE_PUBLISHABLE_KEY;
const supabase = createClient(supabaseUrl, supabasePublishableKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false
  }
});
export {
  DEMO_JUDGE_EMAIL,
  DEMO_JUDGE_PASSWORD,
  isDemoJudgeEmail,
  supabase
};
