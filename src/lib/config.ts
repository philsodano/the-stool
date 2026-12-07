/**
 * Runtime configuration. Everything external is optional: with no env vars set the app
 * runs fully on the bundled, sourced seed data, and business/admin writes are stored in
 * the browser ("demo mode").
 */
export const config = {
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
  mapboxToken: process.env.NEXT_PUBLIC_MAPBOX_TOKEN ?? "",
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
};

export const hasSupabase = Boolean(config.supabaseUrl && config.supabaseAnonKey);
export const hasMapbox = Boolean(config.mapboxToken);
/** Demo mode = no backend; writes go to localStorage and are visible only in this browser. */
export const isDemoMode = !hasSupabase;
