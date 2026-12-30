import type { Metadata } from "next";
import {
  CostSimulationClient,
  type SimulationModelOption,
} from "@/components/simulation/cost-simulation-client";
import { Reveal } from "@/components/ui/reveal";
import { getCatalogModels } from "@/lib/data/catalog";

export const metadata: Metadata = { title: "Simulasi Biaya — VinFast Cocok" };

export default async function SimulasiBiayaPage({
  searchParams,
}: {
  searchParams: Promise<{ model?: string }>;
}) {
  const { model: modelParam } = await searchParams;
  const modelsRaw = await getCatalogModels();

  const models: SimulationModelOption[] = modelsRaw.map((m) => ({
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
      <Reveal className="space-y-6">
      <header className="text-center">
        <h1 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">
          Simulasi Biaya
        </h1>
        <p className="mx-auto mt-2 max-w-2xl text-sm leading-6 text-zinc-600">
          Perkirakan biaya kepemilikan mobil listrik VinFast pilihan Anda per bulan dan per tahun.
        </p>
      </header>
      <CostSimulationClient models={models} initialModelId={modelParam} />
      </Reveal>
    </div>
  );
}
