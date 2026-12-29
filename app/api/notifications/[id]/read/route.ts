import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/server";
import { isSupabaseConfigured } from "@/lib/auth/types";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const uuid = z.string().uuid();

/** POST /api/notifications/[id]/read — tandai satu notifikasi milik sendiri sudah dibaca. */
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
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

  const { id } = await params;
  if (!uuid.safeParse(id).success) {
    return NextResponse.json({ error: "ID notifikasi tidak valid." }, { status: 400 });
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("notifications")
    .update({ dibaca: true })
    .eq("id", id)
    .eq("user_id", current.userId)
    .select("id, dibaca")
    .maybeSingle();
  if (error) {
    console.error("[notifications] gagal menandai dibaca:", error.message);
    return NextResponse.json({ error: "Gagal memperbarui notifikasi." }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ error: "Notifikasi tidak ditemukan." }, { status: 404 });
  }

  return NextResponse.json({ ok: true, id: data.id, dibaca: true });
}
