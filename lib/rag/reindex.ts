import type { SupabaseClient } from "@supabase/supabase-js";
import { chunkMarkdown } from "./chunking";

export type ReindexableDocument = {
  id: string;
  judul: string;
  isi_markdown: string;
};

export type ReindexDocumentResult = {
  documentId: string;
  judul: string;
  chunks: number;
};

/**
 * Pecah satu dokumen menjadi chunk lalu ganti seluruh baris document_chunks
 * milik dokumen tsb (delete + insert). Memakai klien yang diberikan (service
 * role di skrip/seed; di admin CRUD nanti gunakan klien server yang sesuai).
 */
export async function reindexDocument(
  supabase: SupabaseClient,
  doc: ReindexableDocument,
): Promise<ReindexDocumentResult> {
  const chunks = chunkMarkdown(doc.isi_markdown ?? "");

  const { error: deleteError } = await supabase
    .from("document_chunks")
    .delete()
    .eq("document_id", doc.id);
  if (deleteError) {
    throw new Error(`Gagal menghapus chunk lama "${doc.judul}": ${deleteError.message}`);
  }

  if (chunks.length > 0) {
    const rows = chunks.map((c) => ({
      document_id: doc.id,
      urutan: c.urutan,
      isi: c.isi,
      token_count: c.wordCount,
    }));
    const { error: insertError } = await supabase.from("document_chunks").insert(rows);
    if (insertError) {
      throw new Error(`Gagal menyimpan chunk "${doc.judul}": ${insertError.message}`);
    }
  }

  return { documentId: doc.id, judul: doc.judul, chunks: chunks.length };
}

/** Reindex seluruh dokumen di tabel documents (dipakai `npm run reindex`). */
export async function reindexAllDocuments(
  supabase: SupabaseClient,
): Promise<{ documents: number; chunks: number; details: ReindexDocumentResult[] }> {
  const { data, error } = await supabase
    .from("documents")
    .select("id, judul, isi_markdown")
    .order("judul", { ascending: true });
  if (error) {
    throw new Error(`Gagal membaca dokumen: ${error.message}`);
  }

  const docs = (data ?? []) as ReindexableDocument[];
  const details: ReindexDocumentResult[] = [];
  let totalChunks = 0;
  for (const doc of docs) {
    const result = await reindexDocument(supabase, doc);
    details.push(result);
    totalChunks += result.chunks;
  }

  return { documents: docs.length, chunks: totalChunks, details };
}
