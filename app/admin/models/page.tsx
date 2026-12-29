import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/placeholder-page";
import { requireRole } from "@/lib/auth/server";

export const metadata: Metadata = { title: "Kelola Model — Admin VinFast Cocok" };

export default async function AdminModelsPage() {
  await requireRole(["admin"]);
  return (
    <PlaceholderPage
      step="Halaman admin"
      title="Kelola model"
      description="Tambah, ubah, atau nonaktifkan data model mobil beserta harga, spesifikasi, sumber, dan tanggal ambil."
    />
  );
}
