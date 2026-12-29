import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/placeholder-page";
import { requireRole } from "@/lib/auth/server";

export const metadata: Metadata = { title: "Rekomendasi — VinFast Cocok" };

export default async function RekomendasiPage() {
  await requireRole(["pembeli"]);
  return (
    <PlaceholderPage
      step="Halaman calon pembeli"
      title="Rekomendasi model"
      description="Isi budget, jarak harian, jumlah penumpang, dan daya listrik rumah untuk mendapatkan maksimal 3 model dengan skor kecocokan berbasis aturan."
    />
  );
}
