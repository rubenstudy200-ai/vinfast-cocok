import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/placeholder-page";
import { requireRole } from "@/lib/auth/server";

export const metadata: Metadata = { title: "Notifikasi — VinFast Cocok" };

export default async function NotifikasiPage() {
  await requireRole(["pembeli", "sales"]);
  return (
    <PlaceholderPage
      step="Halaman bersama"
      title="Notifikasi"
      description="Pemberitahuan perubahan status booking dan permintaan dihubungi sales untuk akun Anda."
    />
  );
}
