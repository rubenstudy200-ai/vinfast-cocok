import type { Metadata } from "next";
import {
  RecommendationClient,
  type ShowcaseModel,
} from "@/components/recommendation/recommendation-client";
import { requireRole } from "@/lib/auth/server";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Rekomendasi — VinFast Cocok" };

export default async function RekomendasiPage() {
  await requireRole(["pembeli"]);
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("car_models")
    .select(
      "id, slug, nama, varian, harga_otr, kursi, baterai_kwh, jarak_tempuh_km, standar_jarak, gambar_url, diambil_pada, sumber_url",
    )
    .eq("aktif", true)
    .order("nama", { ascending: true })
    .order("varian", { ascending: true });

  if (error) console.error("[rekomendasi] model:", error.message);

  const models: ShowcaseModel[] = (
    (data ?? []) as unknown as Array<{
      id: string;
      slug: string;
      nama: string;
      varian: string | null;
      harga_otr: number | string;
      kursi: number | null;
      baterai_kwh: number | string;
      jarak_tempuh_km: number | string;
      standar_jarak: string;
      gambar_url: string | null;
      diambil_pada: string | null;
      sumber_url: string | null;
    }>
  ).map((m) => ({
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
      <header>
        <h1 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">
          Rekomendasi
        </h1>
        <p className="mt-2 text-sm leading-6 text-zinc-600">
          Pilih model atau isi kebutuhan Anda untuk mendapatkan rekomendasi berbasis aturan.
        </p>
      </header>
      <RecommendationClient models={models} />
    </div>
  );
}
