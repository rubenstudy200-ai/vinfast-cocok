import type { Metadata } from "next";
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
    <section className="mx-auto max-w-5xl space-y-5">
      <div>
        <p className="vf-eyebrow text-emerald-700 dark:text-emerald-400">
          Halaman admin
        </p>
        <h1 className="mt-3 font-display text-3xl font-medium uppercase leading-[1.02] tracking-[-0.01em] text-ink dark:text-zinc-100 sm:text-4xl">
          Kelola dokumen RAG
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-zinc-600 dark:text-zinc-400">
          Tambah atau perbarui dokumen resmi (Markdown). Menyimpan dokumen langsung memecah chunk
          per heading dan mengindeks ulang sehingga dokumen baru dapat dirujuk chatbot. Hapus
          dokumen berarti menghapus seluruh chunk-nya.
        </p>
      </div>
      {error ? (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300"
        >
          Gagal memuat dokumen. Coba muat ulang halaman beberapa saat lagi.
        </p>
      ) : (
        <DocumentsManager documents={documents} />
      )}
    </section>
  );
}
