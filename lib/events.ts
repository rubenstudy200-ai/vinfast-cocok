import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Pencatatan events funnel KPI (PRD 10). Insert hanya lewat server dengan
 * service role (RLS events tidak mengizinkan insert dari browser biasa).
 * Best-effort: kegagalan tidak boleh menggagalkan aksi utama pengguna.
 */

export type EventName = "page_view" | "recommendation_completed" | "booking_created";

export async function recordEvent(params: {
  name: EventName;
  userId?: string | null;
  anonId?: string | null;
  props?: Record<string, unknown>;
}): Promise<boolean> {
  try {
    const admin = createAdminClient();
    const { error } = await admin.from("events").insert({
      name: params.name,
      user_id: params.userId ?? null,
      anon_id: params.anonId ?? null,
      props: params.props ?? {},
    });
    if (error) {
      console.error(`[events] gagal mencatat ${params.name}:`, error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.error(
      `[events] gagal mencatat ${params.name}:`,
      err instanceof Error ? err.message : err,
    );
    return false;
  }
}
