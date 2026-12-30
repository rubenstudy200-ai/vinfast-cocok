import type { Metadata } from "next";
import { AdminPageHeader } from "@/components/admin/admin-ui";
import { ModelsManager, type AdminModelRow } from "@/components/admin/models-manager";
import { requireRole } from "@/lib/auth/server";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Kelola Model — Admin VinFast Cocok" };

export default async function AdminModelsPage() {
  await requireRole(["admin"]);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("car_models")
    .select(
      "id, slug, nama, varian, harga_otr, harga_tanpa_baterai, kursi, jarak_tempuh_km, standar_jarak, baterai_kwh, daya_ac_kw, daya_dc_kw, waktu_charging_dc_menit, rentang_charging_dc, catatan_jarak, catatan_charging, konsumsi_kwh_per_100km, gambar_url, deskripsi, sumber_url, diambil_pada, aktif",
    )
    .order("nama", { ascending: true })
    .order("varian", { ascending: true });

  const models = (data ?? []) as unknown as AdminModelRow[];

  return (
    <section className="mx-auto max-w-6xl space-y-5">
      <AdminPageHeader
        title="Kelola model"
        description="Tambah, ubah, atau nonaktifkan data model mobil beserta harga, spesifikasi, sumber, dan tanggal ambil. Jangan mengarang spesifikasi: isi “data belum tersedia” dengan mengosongkan field opsional (disimpan sebagai null)."
      />
      {error ? (
        <p
          role="alert"
          className="rounded-xl border border-red-100 bg-red-50 px-4 py-2.5 text-sm text-red-700"
        >
          Gagal memuat data model. Coba muat ulang halaman beberapa saat lagi.
        </p>
      ) : (
        <ModelsManager models={models} />
      )}
    </section>
  );
}
