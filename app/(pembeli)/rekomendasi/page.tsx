import type { Metadata } from "next";
import {
  DISCLAIMER_REKOMENDASI,
  RecommendationClient,
} from "@/components/recommendation/recommendation-client";
import { requireRole } from "@/lib/auth/server";

export const metadata: Metadata = { title: "Rekomendasi Model — VinFast Cocok" };

export default async function RekomendasiPage() {
  await requireRole(["pembeli"]);

  return (
    <section className="mx-auto max-w-5xl">
      <p className="vf-eyebrow text-emerald-700 dark:text-emerald-400">
        Halaman calon pembeli
      </p>
      <h1 className="mt-3 font-display text-3xl font-medium uppercase leading-[1.02] tracking-[-0.01em] text-ink dark:text-zinc-100 sm:text-4xl">
        Rekomendasi model VinFast
      </h1>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-zinc-600 dark:text-zinc-400">
        Masukkan budget, jarak harian, jumlah penumpang, dan daya listrik rumah. Sistem
        menghitung skor kecocokan tiap model dengan aturan berbobot, menampilkan maksimal 3
        model terbaik, lalu meminta AI menjelaskan hasilnya dalam bahasa sederhana.
      </p>
      <p
        role="note"
        className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs leading-5 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300"
      >
        {DISCLAIMER_REKOMENDASI}
      </p>

      <div className="mt-5">
        <RecommendationClient />
      </div>
    </section>
  );
}
