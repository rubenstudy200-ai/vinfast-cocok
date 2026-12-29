import { createClient } from "@supabase/supabase-js";

/**
 * Klien Supabase dengan service role key.
 * HANYA untuk server (route handler/server action/script). Jangan pernah diimpor
 * dari Client Component. Melewati RLS — gunakan hanya untuk operasi tepercaya.
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY belum diisi di .env",
    );
  }

  return createClient(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
