import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/placeholder-page";
import { requireRole } from "@/lib/auth/server";

export const metadata: Metadata = { title: "Simulasi Biaya — VinFast Cocok" };

export default async function SimulasiBiayaPage() {
  await requireRole(["pembeli"]);
  return (
    <PlaceholderPage
      step="Halaman calon pembeli"
      title="Simulasi biaya kepemilikan"
      description="Perkiraan biaya listrik, pengisian, dan kepemilikan dibandingkan mobil bensin berdasarkan input Anda."
    />
  );
}
