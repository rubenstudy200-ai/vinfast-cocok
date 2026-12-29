import { isSupabaseConfigured } from "@/lib/auth/types";
import { createClient } from "@/lib/supabase/server";

/**
 * Hitung notifikasi belum dibaca milik pengguna login (server, RLS own).
 * Dipakai AppShell untuk badge awal; polling memperbarui via API.
 * Tidak pernah melempar error: kegagalan → 0.
 */
export async function getUnreadNotificationCount(userId: string): Promise<number> {
  if (!isSupabaseConfigured()) return 0;
  try {
    const supabase = await createClient();
    const { count, error } = await supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("dibaca", false);
    if (error) return 0;
    return count ?? 0;
  } catch {
    return 0;
  }
}
