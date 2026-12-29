import { NextResponse } from "next/server";
import { authorizeAdminApi, parseJsonBody } from "@/lib/admin/api";
import { rapikanModelData } from "@/lib/admin/normalize";
import { modelCreateSchema } from "@/lib/admin/schemas";
import { createClient } from "@/lib/supabase/server";
import { invalidateCatalogCache } from "@/lib/data/catalog-tags";

export const dynamic = "force-dynamic";

const MODEL_COLUMNS =
  "id, slug, nama, varian, harga_otr, harga_tanpa_baterai, kursi, jarak_tempuh_km, standar_jarak, baterai_kwh, daya_ac_kw, daya_dc_kw, waktu_charging_dc_menit, rentang_charging_dc, catatan_jarak, catatan_charging, konsumsi_kwh_per_100km, gambar_url, deskripsi, sumber_url, diambil_pada, aktif, created_at, updated_at";

/** POST /api/admin/models — tambah model baru (khusus admin). */
export async function POST(request: Request) {
  const auth = await authorizeAdminApi();
  if (auth.error) return auth.error;

  const { body, error } = await parseJsonBody(request);
  if (error) return error;

  const parsed = modelCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Input model tidak valid." },
      { status: 400 },
    );
  }

  const supabase = await createClient();
  const { data, error: insertError } = await supabase
    .from("car_models")
    .insert(rapikanModelData(parsed.data))
    .select(MODEL_COLUMNS)
    .single();

  if (insertError || !data) {
    if (insertError?.code === "23505") {
      return NextResponse.json(
        { error: "Slug model sudah dipakai. Gunakan slug lain." },
        { status: 409 },
      );
    }
    console.error("[admin-models] gagal menambah model:", insertError?.message);
    return NextResponse.json({ error: "Gagal menyimpan model." }, { status: 500 });
  }

  invalidateCatalogCache();
  return NextResponse.json({ ok: true, model: data }, { status: 201 });
}
