import { NextResponse } from "next/server";
import { authorizeAdminApi, parseJsonBody } from "@/lib/admin/api";
import { rapikanDealerData } from "@/lib/admin/normalize";
import { dealerCreateSchema } from "@/lib/admin/schemas";
import { createClient } from "@/lib/supabase/server";
import { invalidateCatalogCache } from "@/lib/data/catalog-tags";

export const dynamic = "force-dynamic";

const DEALER_COLUMNS =
  "id, nama, kota, alamat, telepon, jam_buka, jam_tutup, aktif, sumber, created_at, updated_at";

/** POST /api/admin/dealers — tambah dealer (khusus admin). */
export async function POST(request: Request) {
  const auth = await authorizeAdminApi();
  if (auth.error) return auth.error;

  const { body, error } = await parseJsonBody(request);
  if (error) return error;

  const parsed = dealerCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Input dealer tidak valid." },
      { status: 400 },
    );
  }

  const supabase = await createClient();
  const { data, error: insertError } = await supabase
    .from("dealers")
    .insert(rapikanDealerData(parsed.data))
    .select(DEALER_COLUMNS)
    .single();

  if (insertError || !data) {
    if (insertError?.code === "23505") {
      return NextResponse.json(
        { error: "Nama dealer sudah dipakai." },
        { status: 409 },
      );
    }
    console.error("[admin-dealers] gagal menambah dealer:", insertError?.message);
    return NextResponse.json({ error: "Gagal menyimpan dealer." }, { status: 500 });
  }

  invalidateCatalogCache();
  return NextResponse.json({ ok: true, dealer: data }, { status: 201 });
}
