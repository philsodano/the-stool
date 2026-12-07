"use client";
import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { config, hasSupabase } from "@/lib/config";

let client: SupabaseClient | null = null;

/** Browser Supabase client, or null in demo mode. */
export function getBrowserSupabase(): SupabaseClient | null {
  if (!hasSupabase) return null;
  client ??= createBrowserClient(config.supabaseUrl, config.supabaseAnonKey);
  return client;
}
