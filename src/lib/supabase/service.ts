import { createClient as createSupabaseClient } from "@supabase/supabase-js";

/**
 * Service-role Supabase client: SERVER ONLY. Used for the one write a browser
 * must never be able to make on its own: marking a booking as paid.
 *
 * SUPABASE_SERVICE_ROLE_KEY has no NEXT_PUBLIC_ prefix, so Next.js never puts
 * it in browser bundles. Only import this from server actions and server code.
 */
export function createServiceClient() {
  if (typeof window !== "undefined") throw new Error("The service client must not be used in the browser.");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    throw new Error("Payments are not configured. Set SUPABASE_SERVICE_ROLE_KEY in .env.local (server only).");
  }
  return createSupabaseClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
