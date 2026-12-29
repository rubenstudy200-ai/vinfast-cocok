import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/server";
import { isSupabaseConfigured } from "@/lib/auth/types";
import { createClient } from "@/lib/supabase/server";

/** GET /api/chat/sessions/[id] — detail sesi + pesan (hanya milik pembeli sendiri). */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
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

  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Sesi chat tidak ditemukan." }, { status: 404 });
  }

  const supabase = await createClient();
  const { data: session, error: sessionError } = await supabase
    .from("chat_sessions")
    .select("id, judul, consent_followup, created_at, updated_at")
    .eq("id", id)
    .eq("user_id", current.userId)
    .maybeSingle();

  if (sessionError) {
    return NextResponse.json({ error: "Gagal membuka sesi chat." }, { status: 500 });
  }
  if (!session) {
    return NextResponse.json({ error: "Sesi chat tidak ditemukan." }, { status: 404 });
  }

  const { data: messages, error: messagesError } = await supabase
    .from("chat_messages")
    .select("id, role, isi, sumber, kategori_jawaban, latency_ms, created_at")
    .eq("session_id", id)
    .order("created_at", { ascending: true })
    .order("id", { ascending: true });

  if (messagesError) {
    return NextResponse.json({ error: "Gagal memuat pesan." }, { status: 500 });
  }

  return NextResponse.json({
    session,
    messages: (messages ?? []).map((m) => ({
      ...m,
      sumber: Array.isArray(m.sumber) ? m.sumber : [],
    })),
  });
}
