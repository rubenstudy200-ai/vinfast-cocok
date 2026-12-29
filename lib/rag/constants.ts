/** Konstanta RAG leksikal (PRD 5.2). */

/** Jumlah chunk teratas yang diambil dari retrieval. */
export const RAG_TOP_K = 5;

/**
 * Ambang skor relevansi minimum (skor gabungan = ts_rank + 0.5 * similarity).
 * Bila skor terbaik < ambang ini, LLM tidak dipanggil dan chatbot langsung
 * menjawab `tidak_tahu`.
 *
 * CATATAN KALIBRASI: 0.02 adalah ambang awal hasil uji lokal PGlite dengan
 * korpus sintetis. Karena query berbentuk OR panjang (tanpa stopword),
 * ts_rank mengecil seiring banyaknya kata kunci (mis. pertanyaan 8 kata →
 * ts_rank ±0.015), sehingga ambang terlalu tinggi akan membuang chunk relevan.
 * Ambang ini WAJIB dikalibrasi ulang memakai korpus dokumen resmi pada
 * Langkah 10 (skrip evaluasi retrieval) dan diperbarui di sini bila perlu.
 * Bobot 0.5 harus sama dengan fungsi SQL `match_document_chunks` di migrasi
 * 20261229000300_rag_retrieval.sql.
 */
export const RAG_MIN_SCORE = 0.02;

/** Bobot similarity pg_trgm pada skor gabungan (samakan dengan SQL). */
export const RAG_TRGM_WEIGHT = 0.5;
