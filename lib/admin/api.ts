import { NextResponse } from "next/server";
import { getCurrentUser, type CurrentUser } from "@/lib/auth/server";
import { isSupabaseConfigured } from "@/lib/auth/types";

/**
 * Guard standar route handler admin: env Supabase → sesi login → role admin.
 * Semua operasi CRUD admin wajib memanggil ini di server.
 */
export async function authorizeAdminApi(): Promise<
  { current: CurrentUser; error: null } | { current: null; error: NextResponse }
> {
  if (!isSupabaseConfigured()) {
    return {
      current: null,
      error: NextResponse.json(
        { error: "Supabase belum dikonfigurasi. Isi .env terlebih dahulu." },
        { status: 503 },
      ),
    };
  }

  const current = await getCurrentUser();
  if (!current) {
    return {
      current: null,
      error: NextResponse.json(
        { error: "Sesi Anda tidak valid. Silakan masuk kembali." },
        { status: 401 },
      ),
    };
  }
  if (current.profile.role !== "admin") {
    return {
      current: null,
      error: NextResponse.json(
        { error: "Halaman ini hanya dapat diakses oleh admin." },
        { status: 403 },
      ),
    };
  }

  return { current, error: null };
}

export async function parseJsonBody(
  request: Request,
): Promise<{ body: unknown; error: NextResponse | null }> {
  try {
    return { body: await request.json(), error: null };
  } catch {
    return {
      body: null,
      error: NextResponse.json({ error: "Format permintaan tidak valid." }, { status: 400 }),
    };
  }
}
