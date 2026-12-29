import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeAdminApi, parseJsonBody } from "@/lib/admin/api";
import { rapikanDealerData } from "@/lib/admin/normalize";
import { dealerCreateSchema, dealerUpdateSchema } from "@/lib/admin/schemas";
import { createClient } from "@/lib/supabase/server";
import { invalidateCatalogCache } from "@/lib/data/catalog-tags";

export const dynamic = "force-dynamic";

const uuid = z.string().uuid();

/** PATCH /api/admin/dealers/[id] — ubah dealer atau ubah status aktif (soft delete). */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await authorizeAdminApi();
  if (auth.error) return auth.error;

  const { id } = await params;
  if (!uuid.safeParse(id).success) {
    return NextResponse.json({ error: "ID dealer tidak valid." }, { status: 400 });
  }

  const { body, error } = await parseJsonBody(request);
  if (error) return error;

  const parsed = dealerUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Input dealer tidak valid." },
      { status: 400 },
    );
  }

  const supabase = await createClient();
  const { data: existing, error: readError } = await supabase
    .from("dealers")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (readError) {
    console.error("[admin-dealers] gagal membaca dealer:", readError.message);
    return NextResponse.json({ error: "Gagal memuat dealer." }, { status: 500 });
  }
  if (!existing) {
    return NextResponse.json({ error: "Dealer tidak ditemukan." }, { status: 404 });
  }

  const merged = dealerCreateSchema.safeParse({ ...existing, ...parsed.data });
  if (!merged.success) {
    return NextResponse.json(
      { error: merged.error.issues[0]?.message ?? "Data dealer tidak valid." },
      { status: 400 },
    );
  }

  const { data, error: updateError } = await supabase
    .from("dealers")
    .update(rapikanDealerData(merged.data))
    .eq("id", id)
    .select(
      "id, nama, kota, alamat, telepon, jam_buka, jam_tutup, aktif, sumber, created_at, updated_at",
    )
    .maybeSingle();

  if (updateError) {
    if (updateError.code === "23505") {
      return NextResponse.json({ error: "Nama dealer sudah dipakai." }, { status: 409 });
    }
    console.error("[admin-dealers] gagal mengubah dealer:", updateError.message);
    return NextResponse.json({ error: "Gagal memperbarui dealer." }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ error: "Dealer tidak ditemukan." }, { status: 404 });
  }

  invalidateCatalogCache();
  return NextResponse.json({ ok: true, dealer: data });
}
