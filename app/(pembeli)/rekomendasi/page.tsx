import type { Metadata } from "next";
import {
  RecommendationClient,
  type ShowcaseModel,
} from "@/components/recommendation/recommendation-client";
import { Reveal } from "@/components/ui/reveal";
import { getCatalogModels } from "@/lib/data/catalog";

export const metadata: Metadata = { title: "Rekomendasi — VinFast Cocok" };

export default async function RekomendasiPage() {
  const modelsRaw = await getCatalogModels();

  const models: ShowcaseModel[] = modelsRaw.map((m) => ({
    id: m.id,
    slug: m.slug,
    nama: m.nama,
    varian: m.varian ?? null,
    harga_otr: Number(m.harga_otr),
    jarak_tempuh_km: Number(m.jarak_tempuh_km),
    baterai_kwh: Number(m.baterai_kwh),
    kursi: m.kursi ?? null,
    standar_jarak: m.standar_jarak ?? "NEDC",
    gambar_url: m.gambar_url ?? null,
    diambil_pada: m.diambil_pada ?? null,
    sumber_url: m.sumber_url ?? null,
  }));

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <Reveal className="space-y-6">
      <header className="text-center">
        <h1 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">
          Rekomendasi
        </h1>
        <p className="mx-auto mt-2 max-w-2xl text-sm leading-6 text-zinc-600">
          Pilih model atau isi kebutuhan Anda untuk mendapatkan rekomendasi berbasis aturan.
        </p>
      </header>
      <RecommendationClient models={models} />
      </Reveal>
    </div>
  );
}
