import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/placeholder-page";
import { requireRole } from "@/lib/auth/server";

export const metadata: Metadata = { title: "Kelola Pengguna — Admin VinFast Cocok" };

export default async function AdminUsersPage() {
  await requireRole(["admin"]);
  return (
    <PlaceholderPage
      step="Halaman admin"
      title="Kelola pengguna & role"
      description="Lihat pengguna terdaftar dan atur role serta dealer untuk akun sales. Admin terakhir tidak dapat diturunkan rolenya."
    />
  );
}
