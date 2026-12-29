import "dotenv/config";
import { createAdminClient } from "../lib/supabase/admin";
import { reindexAllDocuments } from "../lib/rag/reindex";

/**
 * Reindex dokumen RAG: baca tabel `documents`, pecah `isi_markdown` menjadi
 * chunk (±500 kata, overlap 60, per heading, baris tabel utuh), lalu ganti
 * isi `document_chunks` dokumen tsb. Butuh .env (Supabase service role).
 *
 * Jalankan: npm run reindex
 */
async function main() {
  const supabase = createAdminClient();
  const result = await reindexAllDocuments(supabase);

  console.log(`Reindex selesai: ${result.documents} dokumen, ${result.chunks} chunk.`);
  for (const d of result.details) {
    console.log(`- ${d.judul}: ${d.chunks} chunk`);
  }
  if (result.documents === 0) {
    console.log(
      "Belum ada dokumen di tabel documents — tambahkan dokumen resmi lalu jalankan reindex lagi.",
    );
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
