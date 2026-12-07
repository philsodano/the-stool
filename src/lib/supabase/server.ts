import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { config, hasSupabase } from "@/lib/config";

/** Cookie-aware client acting as the signed-in user (RLS applies). */
export async function getServerSupabase(): Promise<SupabaseClient | null> {
  if (!hasSupabase) return null;
  const store = await cookies();
  return createServerClient(config.supabaseUrl, config.supabaseAnonKey, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) store.set(name, value, options);
        } catch {
          // Called from a Server Component: cookies are read-only there; proxy.ts refreshes sessions.
        }
      },
    },
  });
}

/** Anonymous public-read client (no cookies), safe to use for cached public data. */
export function getPublicSupabase(): SupabaseClient | null {
  if (!hasSupabase) return null;
  return createClient(config.supabaseUrl, config.supabaseAnonKey, { auth: { persistSession: false } });
}
