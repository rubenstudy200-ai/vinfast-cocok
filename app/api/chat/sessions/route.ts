import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/server";
import { isSupabaseConfigured } from "@/lib/auth/types";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * DELETE /api/chat/sessions — hapus seluruh riwayat percakapan milik pembeli
 * yang sedang login (chat_messages ikut terhapus lewat cascade).
 */
export async function DELETE() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase belum dikonfigurasi." }, { status: 503 });
  }

  const current = await getCurrentUser();
  if (!current) {
    return NextResponse.json({ error: "Sesi Anda tidak valid." }, { status: 401 });
  }
  if (current.profile.role !== "pembeli") {
    return NextResponse.json({ error: "Hanya untuk calon pembeli." }, { status: 403 });
  }

  try {
    const admin = createAdminClient();
    const { error } = await admin
      .from("chat_sessions")
      .delete()
      .eq("user_id", current.userId);
    if (error) {
      return NextResponse.json({ error: "Gagal menghapus riwayat chat." }, { status: 500 });
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Gagal menghapus riwayat chat." }, { status: 500 });
  }
}
