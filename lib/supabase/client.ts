import { createBrowserClient } from "@supabase/ssr";

/** Klien Supabase untuk Client Component (anon key, dibatasi RLS). */
export function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY belum diisi di .env",
    );
  }

  return createBrowserClient(url, anonKey);
}
