import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/placeholder-page";
import { requireRole } from "@/lib/auth/server";

export const metadata: Metadata = { title: "Kelola Dokumen — Admin VinFast Cocok" };

export default async function AdminDocumentsPage() {
  await requireRole(["admin"]);
  return (
    <PlaceholderPage
      step="Halaman admin"
      title="Kelola dokumen RAG"
      description="Unggah, ubah, aktif/nonaktifkan dokumen resmi, lalu jalankan re-index chunk untuk chatbot."
    />
  );
}
