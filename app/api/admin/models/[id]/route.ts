import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeAdminApi, parseJsonBody } from "@/lib/admin/api";
import { rapikanModelData } from "@/lib/admin/normalize";
import { modelCreateSchema, modelUpdateSchema } from "@/lib/admin/schemas";
import { createClient } from "@/lib/supabase/server";
import { invalidateCatalogCache } from "@/lib/data/catalog-tags";

export const dynamic = "force-dynamic";

const uuid = z.string().uuid();

/** PATCH /api/admin/models/[id] — ubah model atau ubah status aktif (soft delete). */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await authorizeAdminApi();
  if (auth.error) return auth.error;

  const { id } = await params;
  if (!uuid.safeParse(id).success) {
    return NextResponse.json({ error: "ID model tidak valid." }, { status: 400 });
  }

  const { body, error } = await parseJsonBody(request);
  if (error) return error;

  const parsed = modelUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Input model tidak valid." },
      { status: 400 },
    );
  }

  const supabase = await createClient();
  const { data: existing, error: readError } = await supabase
    .from("car_models")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (readError) {
    console.error("[admin-models] gagal membaca model:", readError.message);
    return NextResponse.json({ error: "Gagal memuat model." }, { status: 500 });
  }
  if (!existing) {
    return NextResponse.json({ error: "Model tidak ditemukan." }, { status: 404 });
  }

  const merged = modelCreateSchema.safeParse({ ...existing, ...parsed.data });
  if (!merged.success) {
    return NextResponse.json(
      { error: merged.error.issues[0]?.message ?? "Data model tidak valid." },
      { status: 400 },
    );
  }

  const { data, error: updateError } = await supabase
    .from("car_models")
    .update(rapikanModelData(merged.data))
    .eq("id", id)
    .select(
      "id, slug, nama, varian, harga_otr, harga_tanpa_baterai, kursi, jarak_tempuh_km, standar_jarak, baterai_kwh, daya_ac_kw, daya_dc_kw, waktu_charging_dc_menit, rentang_charging_dc, catatan_jarak, catatan_charging, konsumsi_kwh_per_100km, gambar_url, deskripsi, sumber_url, diambil_pada, aktif, created_at, updated_at",
    )
    .maybeSingle();

  if (updateError) {
    if (updateError.code === "23505") {
      return NextResponse.json(
        { error: "Slug model sudah dipakai. Gunakan slug lain." },
        { status: 409 },
      );
    }
    console.error("[admin-models] gagal mengubah model:", updateError.message);
    return NextResponse.json({ error: "Gagal memperbarui model." }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ error: "Model tidak ditemukan." }, { status: 404 });
  }

  invalidateCatalogCache();
  return NextResponse.json({ ok: true, model: data });
}
