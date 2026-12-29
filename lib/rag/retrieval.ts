import type { SupabaseClient } from "@supabase/supabase-js";
import { RAG_MIN_SCORE, RAG_TOP_K } from "./constants";
import { buildOrTsQuery } from "./query";
import type { RetrievedChunk } from "./answer";

type MatchRow = {
  chunk_id: string;
  document_id: string;
  judul: string;
  url_sumber: string;
  kategori: string;
  tanggal_ambil: string;
  urutan: number;
  isi: string;
  ts_rank: number;
  trgm_similarity: number;
  skor: number;
};

/**
 * Retrieval leksikal dari tabel documents/document_chunks (PRD 5.2):
 * - query = kata kunci pertanyaan digabung OR (tanpa daftar stopword),
 *   konfigurasi `simple`;
 * - peringkat ts_rank + pg_trgm similarity dihitung fungsi SQL
 *   `match_document_chunks` (migrasi 20261229000300_rag_retrieval.sql) atas
 *   dokumen aktif, lalu difilter ambang RAG_MIN_SCORE dan diambil top 5.
 *
 * RLS berlaku (security invoker): pemanggil hanya melihat dokumen aktif.
 */
export async function retrieveChunks(
  supabase: Pick<SupabaseClient, "rpc">,
  question: string,
): Promise<RetrievedChunk[]> {
  const tsQuery = buildOrTsQuery(question);
  if (!tsQuery) return [];

  const { data, error } = await supabase.rpc("match_document_chunks", {
    p_query: question,
    p_tsquery: tsQuery,
    p_limit: RAG_TOP_K,
  });

  if (error) {
    throw new Error(`Retrieval gagal: ${error.message}`);
  }

  const rows = (Array.isArray(data) ? data : []) as MatchRow[];
  return rows
    .filter((row) => Number(row.skor) >= RAG_MIN_SCORE)
    .slice(0, RAG_TOP_K)
    .map((row) => ({
      chunkId: row.chunk_id,
      documentId: row.document_id,
      judul: row.judul,
      urlSumber: row.url_sumber,
      kategori: row.kategori,
      tanggalAmbil: row.tanggal_ambil,
      urutan: row.urutan,
      isi: row.isi,
      tsRank: Number(row.ts_rank),
      trgmSimilarity: Number(row.trgm_similarity),
      skor: Number(row.skor),
    }));
}
