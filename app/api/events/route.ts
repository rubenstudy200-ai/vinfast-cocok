import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/server";
import { isSupabaseConfigured } from "@/lib/auth/types";
import { recordEvent } from "@/lib/events";

export const dynamic = "force-dynamic";

const pageViewSchema = z.object({
  name: z.literal("page_view"),
  anonId: z.string().trim().min(8, "anonId tidak valid.").max(64, "anonId terlalu panjang."),
  path: z.string().trim().min(1).max(200),
});

/**
 * POST /api/events — mencatat `page_view` dari browser (pengunjung anonim atau
 * login). Event funnel lain (`recommendation_completed`, `booking_created`)
 * dicatat langsung oleh route handler masing-masing di server.
 */
export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase belum dikonfigurasi. Isi .env terlebih dahulu." },
      { status: 503 },
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Format permintaan tidak valid." }, { status: 400 });
  }

  const parsed = pageViewSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data event tidak valid." },
      { status: 400 },
    );
  }

  // Login opsional: pengunjung anonim tetap tercatat lewat anonId.
  const current = await getCurrentUser();

  const ok = await recordEvent({
    name: "page_view",
    userId: current?.userId ?? null,
    anonId: parsed.data.anonId,
    props: { path: parsed.data.path },
  });

  return NextResponse.json({ ok }, { status: ok ? 200 : 500 });
}
