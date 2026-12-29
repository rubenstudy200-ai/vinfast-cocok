import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/placeholder-page";
import { requireRole } from "@/lib/auth/server";

export const metadata: Metadata = { title: "Kelola Dealer — Admin VinFast Cocok" };

export default async function AdminDealersPage() {
  await requireRole(["admin"]);
  return (
    <PlaceholderPage
      step="Halaman admin"
      title="Kelola dealer"
      description="Tambah, ubah, atau nonaktifkan dealer yang melayani booking test drive dan permintaan dihubungi sales."
    />
  );
}
