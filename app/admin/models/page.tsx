import type { Metadata } from "next";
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
    <section className="mx-auto max-w-5xl space-y-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
          Halaman admin
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 sm:text-3xl">
          Kelola model
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-zinc-600 dark:text-zinc-400">
          Tambah, ubah, atau nonaktifkan data model mobil beserta harga, spesifikasi, sumber, dan
          tanggal ambil. Jangan mengarang spesifikasi: isi &ldquo;data belum tersedia&rdquo; dengan
          mengosongkan field opsional (disimpan sebagai null).
        </p>
      </div>
      {error ? (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300"
        >
          Gagal memuat data model. Coba muat ulang halaman beberapa saat lagi.
        </p>
      ) : (
        <ModelsManager models={models} />
      )}
    </section>
  );
}
