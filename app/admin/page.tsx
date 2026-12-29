import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/placeholder-page";
import { requireRole } from "@/lib/auth/server";

export const metadata: Metadata = { title: "Dashboard Admin — VinFast Cocok" };

export default async function AdminDashboardPage() {
  const current = await requireRole(["admin"]);
  return (
    <PlaceholderPage
      step="Halaman admin"
      title={`Dashboard admin`}
      description={`Halo ${current.profile.nama}. Ringkasan agregat pengguna, booking, prospek, dan funnel KPI akan tampil di sini.`}
    />
  );
}
