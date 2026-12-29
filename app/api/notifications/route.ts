import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/server";
import { isSupabaseConfigured } from "@/lib/auth/types";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const LIMIT_DEFAULT = 50;
const LIMIT_MAX = 100;

/**
 * GET /api/notifications?limit=50 — notifikasi milik pengguna login
 * (terbaru dulu) + jumlah belum dibaca. Dipakai polling 30 dtk & halaman.
 */
export async function GET(request: Request) {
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

  const url = new URL(request.url);
  const rawLimit = Number(url.searchParams.get("limit") ?? LIMIT_DEFAULT);
  const limit = Number.isFinite(rawLimit)
    ? Math.min(Math.max(Math.trunc(rawLimit), 1), LIMIT_MAX)
    : LIMIT_DEFAULT;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("notifications")
    .select("id, tipe, judul, isi, link, dibaca, created_at")
    .eq("user_id", current.userId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) {
    console.error("[notifications] gagal membaca:", error.message);
    return NextResponse.json({ error: "Gagal memuat notifikasi." }, { status: 500 });
  }

  const items = (data ?? []) as Array<{
    id: string;
    tipe: string;
    judul: string;
    isi: string;
    link: string | null;
    dibaca: boolean;
    created_at: string;
  }>;
  const unread_count = items.filter((n) => !n.dibaca).length;

  return NextResponse.json({ items, unread_count });
}
