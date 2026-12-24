import "server-only";

import { createClient } from "@supabase/supabase-js";

// No cookies, session, or service-role key. Database RLS still applies.
// Never reuse a previous visitor's data when visibility is changed or a post is deleted.
export function createAnonymousReadClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
    }
  );
}
