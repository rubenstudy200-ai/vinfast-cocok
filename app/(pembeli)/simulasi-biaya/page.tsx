import type { Metadata } from "next";
import {
  CostSimulationClient,
  type SimulationModelOption,
} from "@/components/simulation/cost-simulation-client";
import { requireRole } from "@/lib/auth/server";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Simulasi Biaya — VinFast Cocok" };

export default async function SimulasiBiayaPage() {
  await requireRole(["pembeli"]);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("car_models")
    .select("id, nama, varian, baterai_kwh, jarak_tempuh_km, standar_jarak, diambil_pada, sumber_url")
    .eq("aktif", true)
    .order("nama", { ascending: true })
    .order("varian", { ascending: true });

  const models: SimulationModelOption[] = (
    (data ?? []) as unknown as Array<{
      id: string;
      nama: string;
      varian: string | null;
      baterai_kwh: number | string;
      jarak_tempuh_km: number | string;
      standar_jarak: string;
      diambil_pada: string | null;
      sumber_url: string | null;
    }>
  ).map((m) => ({
    id: m.id,
    nama: m.nama,
    varian: m.varian ?? null,
    baterai_kwh: Number(m.baterai_kwh),
    jarak_tempuh_km: Number(m.jarak_tempuh_km),
    standar_jarak: m.standar_jarak ?? "NEDC",
    diambil_pada: m.diambil_pada ?? null,
    sumber_url: m.sumber_url ?? null,
  }));

  return (
    <section className="mx-auto max-w-5xl space-y-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
          Halaman calon pembeli
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 sm:text-3xl">
          Simulasi biaya kepemilikan
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-zinc-600 dark:text-zinc-400">
          Bandingkan perkiraan biaya energi dan servis mobil listrik VinFast dengan mobil bensin
          berdasarkan jarak tempuh harian dan asumsi yang bisa Anda ubah sendiri.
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
        <CostSimulationClient models={models} />
      )}
    </section>
  );
}
