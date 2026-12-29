import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/server";
import { isSupabaseConfigured } from "@/lib/auth/types";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/** POST /api/notifications/read-all — tandai semua notifikasi milik sendiri sudah dibaca. */
export async function POST() {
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
  const { data, error } = await supabase
    .from("notifications")
    .update({ dibaca: true })
    .eq("user_id", current.userId)
    .eq("dibaca", false)
    .select("id");
  if (error) {
    console.error("[notifications] gagal menandai semua dibaca:", error.message);
    return NextResponse.json({ error: "Gagal memperbarui notifikasi." }, { status: 500 });
  }

  return NextResponse.json({ ok: true, updated: (data ?? []).length });
}
