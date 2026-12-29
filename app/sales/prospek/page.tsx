import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/placeholder-page";
import { requireRole } from "@/lib/auth/server";

export const metadata: Metadata = { title: "Prospek — Sales VinFast Cocok" };

export default async function ProspekPage() {
  await requireRole(["sales"]);
  return (
    <PlaceholderPage
      step="Halaman sales dealer"
      title="Daftar prospek"
      description="Hanya prospek ber-consent yang terhubung ke dealer Anda melalui booking atau permintaan dihubungi sales yang ditampilkan di sini."
    />
  );
}
