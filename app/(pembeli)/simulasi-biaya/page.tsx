import type { Metadata } from "next";
import {
  CostSimulationClient,
  type SimulationModelOption,
} from "@/components/simulation/cost-simulation-client";
import { requireRole } from "@/lib/auth/server";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Simulasi Biaya — VinFast Cocok" };

export default async function SimulasiBiayaPage({
  searchParams,
}: {
  searchParams: Promise<{ model?: string }>;
}) {
  await requireRole(["pembeli"]);
  const { model: modelParam } = await searchParams;
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("car_models")
    .select("id, nama, varian, baterai_kwh, jarak_tempuh_km, standar_jarak, diambil_pada, sumber_url")
    .eq("aktif", true)
    .order("nama", { ascending: true })
    .order("varian", { ascending: true });

  if (error) console.error("[simulasi] model:", error.message);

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
    <div className="mx-auto w-full max-w-5xl space-y-6 px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <header>
        <h1 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">
          Simulasi Biaya
        </h1>
        <p className="mt-2 text-sm leading-6 text-zinc-600">
          Perkirakan biaya kepemilikan mobil listrik VinFast pilihan Anda per bulan dan per tahun.
        </p>
      </header>
      <CostSimulationClient models={models} initialModelId={modelParam} />
    </div>
  );
}
