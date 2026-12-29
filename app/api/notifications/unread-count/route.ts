import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/server";
import { isSupabaseConfigured } from "@/lib/auth/types";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/** GET /api/notifications/unread-count — jumlah notifikasi belum dibaca (untuk badge). */
export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase belum dikonfigurasi. Isi .env terlebih dahulu." },
      { status: 503 },
    );
  }

  const current = await getCurrentUser();
  if (!current) {
    return NextResponse.json(
      { error: "Sesi Anda tidak valid. Silakan masuk kembali." },
      { status: 401 },
    );
  }

  const supabase = await createClient();
  const { count, error } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("user_id", current.userId)
    .eq("dibaca", false);
  if (error) {
    console.error("[notifications] gagal menghitung belum dibaca:", error.message);
    return NextResponse.json({ error: "Gagal menghitung notifikasi." }, { status: 500 });
  }

  return NextResponse.json({ unread: count ?? 0 });
}
