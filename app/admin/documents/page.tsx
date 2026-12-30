import type { Metadata } from "next";
import { AdminPageHeader } from "@/components/admin/admin-ui";
import {
  DocumentsManager,
  type AdminDocumentRow,
} from "@/components/admin/documents-manager";
import { requireRole } from "@/lib/auth/server";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Kelola Dokumen — Admin VinFast Cocok" };

export default async function AdminDocumentsPage() {
  await requireRole(["admin"]);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("documents")
    .select("id, judul, url_sumber, kategori, tanggal_ambil, isi_markdown, aktif, updated_at")
    .order("judul", { ascending: true });

  const documents = (data ?? []) as unknown as AdminDocumentRow[];

  return (
    <section className="mx-auto max-w-6xl space-y-5">
      <AdminPageHeader
        title="Kelola dokumen RAG"
        description="Tambah atau perbarui dokumen resmi (Markdown). Menyimpan dokumen langsung memecah chunk per heading dan mengindeks ulang sehingga dokumen baru dapat dirujuk chatbot. Hapus dokumen berarti menghapus seluruh chunk-nya."
      />
      {error ? (
        <p
          role="alert"
          className="rounded-xl border border-red-100 bg-red-50 px-4 py-2.5 text-sm text-red-700"
        >
          Gagal memuat dokumen. Coba muat ulang halaman beberapa saat lagi.
        </p>
      ) : (
        <DocumentsManager documents={documents} />
      )}
    </section>
  );
}
