import type { SupabaseClient } from "@supabase/supabase-js";
import { RAG_MIN_SCORE, RAG_TOP_K } from "./constants";
import {
  buildRetrievalTsQuery,
  detectModelEntities,
  normalizeQuestion,
} from "./query";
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

/** Batas kandidat per panggilan SQL (fungsi SQL membatasi maksimum 20). */
const CANDIDATE_LIMIT = 20;

type Intent =
  | "perbandingan"
  | "garansi"
  | "pengisian"
  | "harga"
  | "buyback"
  | "keselamatan"
  | "perusahaan"
  | "servis"
  | "daftar";

function detectIntents(question: string): Set<Intent> {
  const q = normalizeQuestion(question);
  const intents = new Set<Intent>();
  if (/\b(beda|bedanya|perbedaan|perbedaannya|banding|perbandingan|vs|versus|compare)\b/.test(q)) {
    intents.add("perbandingan");
  }
  if (/\b(garansi|garansinya|jaminan|aman|keamanan|keselamatan)\b/.test(q)) intents.add("garansi");
  if (/\b(charge|charging|ngecas|cas|pengisian|daya|listrik|va|rumah|charger|vgreen|gratis)\b/.test(q)) {
    intents.add("pengisian");
  }
  if (/\b(harga|harganya|rp|murah|mahal|biaya|biayanya|otr)\b/.test(q)) intents.add("harga");
  if (/\b(buyback|rvg|jual|kembali)\b/.test(q)) intents.add("buyback");
  if (/\b(aman|keamanan|keselamatan|airbag|fitur)\b/.test(q)) intents.add("keselamatan");
  if (/\b(perusahaan|profil|tentang|sejarah|vingroup|asal)\b/.test(q)) intents.add("perusahaan");
  if (/\b(servis|service|perawatan)\b/.test(q)) intents.add("servis");
  if (/\b(model mana|semua model|paling|terjauh|termurah|termahal|daftar|ranking)\b/.test(q)) {
    intents.add("daftar");
  }
  return intents;
}

function judulCocokDenganModel(judul: string, entitas: string): boolean {
  // "VinFast VF 5" cocok dengan judul "VinFast VF 5", tetapi tidak dengan "VinFast VF 50".
  const j = judul.toLowerCase();
  const e = entitas.toLowerCase();
  if (j === e) return true;
  const idx = j.indexOf(e);
  if (idx < 0) return false;
  return !/[0-9]/.test(j.charAt(idx + e.length) || "");
}

/**
 * Pertanyaan tambahan (tetap leksikal) agar chunk penting tidak tersingkir
 * batas 20 kandidat SQL: satu query per model yang disebut + query topik.
 */
function buildAuxQueries(question: string): string[] {
  const entitas = detectModelEntities(question);
  const intents = detectIntents(question);
  const aux: string[] = [];

  const konteksModel = intents.has("perbandingan")
    ? "spesifikasi varian harga kursi baterai jarak tempuh tenaga torsi garansi"
    : intents.has("pengisian")
      ? "pengisian daya rumah ac dc charging"
      : intents.has("garansi") || intents.has("keselamatan")
        ? "garansi baterai keselamatan fitur"
        : "spesifikasi baterai kwh jarak tempuh tenaga kursi fitur garansi harga";

  for (const e of entitas) aux.push(`${e} ${konteksModel}`);

  if (intents.has("perusahaan")) aux.push("tentang vinfast profil perusahaan vingroup indonesia");
  if (intents.has("buyback") || intents.has("servis")) {
    aux.push("nilai jual kembali buyback rvg servis perawatan");
    aux.push("persentase buyback program 2 12 bulan 80% syarat");
  }
  if (intents.has("pengisian")) aux.push("pengisian daya di rumah charger daya listrik va");
  if (intents.has("garansi")) aux.push("garansi baterai cacat produksi kapasitas langganan");
  if (intents.has("perbandingan") || intents.has("daftar")) {
    aux.push("perbandingan model tabel semua model jarak tempuh baterai harga kursi");
  }

  return [...new Set(aux)];
}

/**
 * Mengurutkan ulang kandidat chunk secara leksikal-deterministik:
 * - boost dokumen model yang disebut di pertanyaan (entitas);
 * - boost dokumen/heading sesuai maksud pertanyaan (perbandingan, garansi, pengisian, harga, buyback, perusahaan);
 * - batasi maksimal 2 chunk per dokumen agar konteks tidak didominasi satu dokumen;
 * - bila beberapa model disebut (perbandingan), pastikan tiap model terwakili.
 */
export function rerankChunks(rows: MatchRow[], question: string): MatchRow[] {
  const entitas = detectModelEntities(question);
  const intents = detectIntents(question);

  const diberiSkor = rows.map((row) => {
    const judul = row.judul.toLowerCase();
    const isi = row.isi.toLowerCase();
    let boost = 0;

    // 1. Entitas model yang disebut pengguna.
    const cocokModel = entitas.some((e) => judulCocokDenganModel(row.judul, e));
    if (entitas.length > 0 && cocokModel) boost += 0.22;
    // Tabel perbandingan memuat spesifikasi ringkas semua model (pelengkap dokumen model).
    if (entitas.length > 0 && judul.includes("perbandingan model")) boost += 0.1;

    // 2. Maksud pertanyaan.
    if (intents.has("perbandingan")) {
      if (judul.includes("perbandingan model")) boost += 0.3;
      if (cocokModel && /##\s*(varian|spesifikasi)/.test(isi)) boost += 0.12;
      if (/##\s*(varian|spesifikasi)/.test(isi)) boost += 0.06;
    }
    if (intents.has("garansi")) {
      if (judul.includes("garansi baterai")) boost += 0.28;
      if (/##\s*garansi/.test(isi)) boost += 0.1;
      if (cocokModel && /##\s*garansi/.test(isi)) boost += 0.08;
    }
    if (intents.has("pengisian")) {
      if (judul.includes("pengisian daya di rumah")) boost += 0.32;
      if (/##\s*pengisian/.test(isi)) boost += 0.12;
      if (cocokModel && /##\s*pengisian/.test(isi)) boost += 0.08;
    }
    if (intents.has("harga")) {
      if (judul.includes("daftar harga")) boost += 0.25;
      if (judul.includes("perbandingan model")) boost += 0.12;
    }
    if (intents.has("buyback") || intents.has("servis")) {
      if (judul.includes("nilai jual kembali")) boost += 0.3;
    }
    if (intents.has("keselamatan")) {
      if (/##\s*keselamatan/.test(isi)) boost += 0.08;
    }
    if (intents.has("perusahaan")) {
      if (judul.includes("tentang vinfast")) boost += 0.4;
    }
    if (intents.has("daftar")) {
      if (judul.includes("perbandingan model")) boost += 0.28;
      if (judul.includes("daftar harga")) boost += 0.08;
    }

    return { row, skor: Number(row.skor) + boost };
  });

  diberiSkor.sort((a, b) => b.skor - a.skor);

  const terpilih: MatchRow[] = [];
  const jumlahPerDokumen = new Map<string, number>();
  const sudahAda = new Set<string>();
  const ambil = (row: MatchRow) => {
    if (sudahAda.has(row.chunk_id)) return false;
    const n = jumlahPerDokumen.get(row.document_id) ?? 0;
    if (n >= 2) return false;
    terpilih.push(row);
    sudahAda.add(row.chunk_id);
    jumlahPerDokumen.set(row.document_id, n + 1);
    return true;
  };

  // 3. Perbandingan: satu chunk terbaik untuk tiap model yang disebut lebih dulu.
  for (const e of entitas) {
    if (terpilih.length >= RAG_TOP_K) break;
    const kandidat = diberiSkor.find(
      (x) => judulCocokDenganModel(x.row.judul, e) && !sudahAda.has(x.row.chunk_id),
    );
    if (kandidat) ambil(kandidat.row);
  }

  // 4. Isi sisa slot dari kandidat terbaik dengan batas 2 chunk per dokumen.
  for (const kandidat of diberiSkor) {
    if (terpilih.length >= RAG_TOP_K) break;
    ambil(kandidat.row);
  }
  // Bila korpus sangat sempit (semua satu dokumen), longgarkan batas agar tetap terisi.
  if (terpilih.length < RAG_TOP_K) {
    for (const kandidat of diberiSkor) {
      if (terpilih.length >= RAG_TOP_K) break;
      if (sudahAda.has(kandidat.row.chunk_id)) continue;
      terpilih.push(kandidat.row);
      sudahAda.add(kandidat.row.chunk_id);
    }
  }

  return terpilih;
}

/**
 * Retrieval leksikal dari tabel documents/document_chunks (PRD 5.2):
 * - query = kata kunci pertanyaan (dinormalisasi + sinonim domain) digabung OR,
 *   konfigurasi `simple`, tanpa daftar stopword;
 * - panggil fungsi SQL `match_document_chunks` (ts_rank + 0.5 * pg_trgm) untuk
 *   pertanyaan utama + query tambahan per model/topik, gabungkan kandidat;
 * - urutkan ulang secara leksikal-deterministik oleh `rerankChunks`
 *   (boost entitas model & maksud pertanyaan, maks 2 chunk per dokumen, top 5).
 *
 * RLS berlaku (security invoker): pemanggil hanya melihat dokumen aktif.
 */
export async function retrieveChunks(
  supabase: Pick<SupabaseClient, "rpc">,
  question: string,
): Promise<RetrievedChunk[]> {
  const queries = [question, ...buildAuxQueries(question)];
  const results = await Promise.all(
    queries.map(async (q) => {
      const tsQuery = buildRetrievalTsQuery(q);
      if (!tsQuery) return [] as MatchRow[];
      const { data, error } = await supabase.rpc("match_document_chunks", {
        p_query: q,
        p_tsquery: tsQuery,
        p_limit: CANDIDATE_LIMIT,
      });
      if (error) throw new Error(`Retrieval gagal: ${error.message}`);
      return (Array.isArray(data) ? data : []) as MatchRow[];
    }),
  );

  // Gabungkan kandidat dari semua query; skor chunk = skor terbaik yang pernah didapat.
  const byId = new Map<string, MatchRow>();
  for (const rows of results) {
    for (const row of rows) {
      if (Number(row.skor) < RAG_MIN_SCORE) continue;
      const prev = byId.get(row.chunk_id);
      if (!prev || Number(row.skor) > Number(prev.skor)) {
        byId.set(row.chunk_id, row);
      }
    }
  }

  const top = rerankChunks([...byId.values()], question).slice(0, RAG_TOP_K);

  return top.map((row) => ({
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
