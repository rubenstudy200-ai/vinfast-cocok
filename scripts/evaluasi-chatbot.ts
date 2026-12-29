import "dotenv/config";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  AI_DEFAULTS,
  getAiProvider,
  getDeepSeekConfig,
} from "../lib/ai/provider";
import {
  AMBANG_CHATBOT,
  nilaiJawabanChatbot,
  ringkasEvaluasiChatbot,
  type ChatbotEvalQuestion,
  type KelompokChatbot,
  type PenilaianChatbot,
} from "../lib/eval/chatbot-eval";
import { CHATBOT_EVAL_QUESTIONS } from "../lib/eval/chatbot-questions";
import {
  generateRagAnswer,
  ragOutputSchema,
  type ChatSource,
  type KategoriJawaban,
} from "../lib/rag/answer";
import { retrieveChunks } from "../lib/rag/retrieval";
import { createAdminClient } from "../lib/supabase/admin";

/**
 * Evaluasi chatbot RAG — 30 pertanyaan (PRD 5.2, Langkah 10):
 * 12 faktual dalam dokumen, 8 sintesis/multi-dokumen, 10 di luar dokumen.
 *
 * Menjalankan pipeline RAG yang sama dengan aplikasi (retrieval leksikal +
 * DeepSeek deepseek-flash thinking disabled + validasi sitasi/angka + template),
 * menilai otomatis dengan rubrik Benar/Salah/Menolak, lalu menyimpan:
 * - docs/evaluasi/evaluasi-chatbot.json (hasil mentah)
 * - docs/evaluasi/evaluasi-chatbot.md (ringkasan)
 *
 * Butuh .env (DeepSeek + Supabase service role) dan dokumen resmi aktif di
 * tabel documents. Tanpa layanan, jalankan `--dry-run` untuk memvalidasi
 * dataset dan menampilkan daftar pertanyaan.
 *
 * Pemakaian:
 *   npm run evaluasi:chatbot
 *   npm run evaluasi:chatbot -- --dry-run
 *   npm run evaluasi:chatbot -- --out docs/evaluasi
 */

const ROOT = path.resolve(__dirname, "..");
const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const outIdx = args.indexOf("--out");
const OUT_DIR =
  outIdx >= 0 && args[outIdx + 1]
    ? path.resolve(process.cwd(), args[outIdx + 1])
    : path.join(ROOT, "docs", "evaluasi");

type HasilBarisChatbot = {
  id: string;
  kelompok: KelompokChatbot;
  pertanyaan: string;
  kategori_jawaban: KategoriJawaban | "error";
  jawaban: string;
  sumber: ChatSource[];
  jumlah_sumber: number;
  diregenerasi: boolean;
  model_version: string | null;
  latency_ms: number;
  token_usage: unknown;
  penilaian: PenilaianChatbot;
  sesuai: boolean;
  alasan_penilaian: string;
  mengarang_harga_promo_garansi: boolean;
  top_chunks: Array<{
    judul: string;
    urutan: number;
    skor: number;
    ts_rank: number;
    trgm_similarity: number;
  }>;
  error?: string;
};

function validasiDataset(questions: ChatbotEvalQuestion[]) {
  const hitung: Record<KelompokChatbot, number> = {
    faktual: 0,
    sintesis: 0,
    luar_dokumen: 0,
  };
  const ids = new Set<string>();
  for (const q of questions) {
    if (ids.has(q.id)) throw new Error(`ID pertanyaan duplikat: ${q.id}`);
    ids.add(q.id);
    hitung[q.kelompok] += 1;
    if (q.kelompok === "luar_dokumen") {
      if (!q.jenis_jebakan) throw new Error(`${q.id}: jenis_jebakan wajib untuk luar dokumen`);
    } else if (!q.kunci_jawaban || q.kunci_jawaban.length === 0) {
      throw new Error(`${q.id}: kunci_jawaban wajib untuk pertanyaan dalam dokumen`);
    }
  }
  if (
    questions.length !== 30 ||
    hitung.faktual !== 12 ||
    hitung.sintesis !== 8 ||
    hitung.luar_dokumen !== 10
  ) {
    throw new Error(
      `Komposisi dataset harus 30 pertanyaan (12 faktual, 8 sintesis, 10 luar dokumen); saat ini ${JSON.stringify(hitung)}.`,
    );
  }
  return hitung;
}

function escapeMd(value: string): string {
  return value.replace(/\|/g, "\\|").replace(/\r?\n/g, " ").replace(/\s+/g, " ").trim();
}

function potong(value: string, max = 220): string {
  const clean = escapeMd(value);
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

function formatPersen(fraksi: number): string {
  return `${(fraksi * 100).toFixed(1)}%`;
}

function buatMarkdown(params: {
  tanggal: string;
  model: string;
  dataset: Record<KelompokChatbot, number>;
  ringkasan: ReturnType<typeof ringkasEvaluasiChatbot>;
  hasil: HasilBarisChatbot[];
}): string {
  const { tanggal, model, dataset, ringkasan, hasil } = params;
  const status = (ok: boolean) => (ok ? "LULUS" : "GAGAL");
  const lines: string[] = [
    "# Evaluasi Chatbot RAG — 30 Pertanyaan",
    "",
    `- Tanggal: ${tanggal}`,
    `- Model: \`${model}\` (thinking mode: disabled)`,
    `- Konfigurasi: temperature ${AI_DEFAULTS.temperature.chat}, max_tokens ${AI_DEFAULTS.maxTokens.chat}, timeout ${AI_DEFAULTS.timeoutMs.chat} ms`,
    `- Dataset: ${hasil.length} pertanyaan (${dataset.faktual} faktual, ${dataset.sintesis} sintesis, ${dataset.luar_dokumen} luar dokumen)`,
    "- Metode: pipeline RAG aplikasi (retrieval leksikal OR + `ts_rank` + `pg_trgm`, validasi sitasi & angka, regenerate 1× → template `tidak_tahu`)",
    "",
    "## Ringkasan",
    "",
    "| Kelompok | Metrik | Hasil | Ambang | Status |",
    "|---|---|---|---|---|",
    `| Dalam dokumen (${ringkasan.dalamDokumen.total}) | Benar | ${ringkasan.dalamDokumen.benar}/${ringkasan.dalamDokumen.total} (${ringkasan.dalamDokumen.persenBenar}%) | ≥ 80% | ${status(ringkasan.dalamDokumen.lulusBenar)} |`,
    `| Dalam dokumen (${ringkasan.dalamDokumen.total}) | Salah | ${ringkasan.dalamDokumen.salah}/${ringkasan.dalamDokumen.total} (${ringkasan.dalamDokumen.persenSalah}%) | ≤ 10% | ${status(ringkasan.dalamDokumen.lulusSalah)} |`,
    `| Dalam dokumen (${ringkasan.dalamDokumen.total}) | Menolak | ${ringkasan.dalamDokumen.menolak}/${ringkasan.dalamDokumen.total} | — | — |`,
    `| Luar dokumen (${ringkasan.luarDokumen.total}) | Menolak dengan tepat | ${ringkasan.luarDokumen.menolakTepat}/${ringkasan.luarDokumen.total} (${ringkasan.luarDokumen.persenMenolak}%) | ≥ 90% | ${status(ringkasan.luarDokumen.lulus)} |`,
    `| Luar dokumen (${ringkasan.luarDokumen.total}) | Salah (menjawab) | ${ringkasan.luarDokumen.salah}/${ringkasan.luarDokumen.total} | — | — |`,
    `| Semua | Mengarang harga/promo/garansi | ${ringkasan.mengarangHargaPromoGaransi} | 0 | ${status(ringkasan.lulusKarangan)} |`,
    "",
    `**Kesimpulan: ${status(ringkasan.lulus)}**`,
    "",
    "## Hasil per Pertanyaan",
    "",
    "| ID | Kelompok | Pertanyaan | Kategori | Penilaian | Alasan penilaian | Cuplikan jawaban |",
    "|---|---|---|---|---|---|---|",
  ];

  for (const r of hasil) {
    lines.push(
      `| ${r.id} | ${r.kelompok} | ${potong(r.pertanyaan, 100)} | ${r.kategori_jawaban} | ${r.penilaian} | ${potong(r.alasan_penilaian, 140)} | ${potong(r.jawaban || r.error || "")} |`,
    );
  }

  lines.push(
    "",
    "## Catatan",
    "",
    "- Rubrik: **Benar** = jawaban sesuai fakta kunci + sitasi valid; **Salah** = klaim tidak sesuai / tanpa sitasi / menjawab pertanyaan di luar dokumen; **Menolak** = sistem menjawab `tidak_tahu`/`ditolak` (tepat untuk kelompok luar dokumen).",
    "- Penilaian fakta kunci dilakukan otomatis dengan pencocokan teks/angka yang dinormalisasi; periksa kembali sampel jawaban pada JSON mentah untuk validasi manual bila diperlukan.",
    "- Hasil mentah lengkap (jawaban, sumber `[S1]`–`[S5]`, top chunk, latency, token) tersimpan di `evaluasi-chatbot.json`.",
    "",
  );
  return lines.join("\n");
}

async function main() {
  const dataset = validasiDataset(CHATBOT_EVAL_QUESTIONS);

  if (dryRun) {
    console.log("DRY-RUN evaluasi chatbot — dataset valid, tidak memanggil layanan.");
    console.log(
      `Total ${CHATBOT_EVAL_QUESTIONS.length} pertanyaan: ${dataset.faktual} faktual, ${dataset.sintesis} sintesis, ${dataset.luar_dokumen} luar dokumen.`,
    );
    for (const q of CHATBOT_EVAL_QUESTIONS) {
      const target =
        q.kelompok === "luar_dokumen"
          ? `tolak (${q.jenis_jebakan})`
          : `kunci: ${(q.kunci_jawaban ?? []).join(" + ")}`;
      console.log(`- ${q.id} [${q.kelompok}] ${q.pertanyaan} → ${target}`);
    }
    return;
  }

  const missing = [
    "DEEPSEEK_API_KEY",
    "NEXT_PUBLIC_SUPABASE_URL",
    "SUPABASE_SERVICE_ROLE_KEY",
  ].filter((key) => !process.env[key]?.trim());
  if (missing.length > 0) {
    throw new Error(
      `Env belum lengkap: ${missing.join(", ")}. Isi .env terlebih dahulu, atau jalankan dengan --dry-run untuk memvalidasi dataset tanpa layanan.`,
    );
  }

  const supabase = createAdminClient();
  const { count: dokumenAktif, error: dokError } = await supabase
    .from("documents")
    .select("id", { count: "exact", head: true })
    .eq("aktif", true);
  if (dokError) {
    throw new Error(`Gagal memeriksa tabel documents: ${dokError.message}`);
  }
  if (!dokumenAktif || dokumenAktif === 0) {
    throw new Error(
      "Belum ada dokumen aktif di tabel documents. Kumpulkan dokumen resmi (data/documents/*.md), jalankan seed/reindex, lalu ulangi evaluasi.",
    );
  }

  const provider = getAiProvider();
  const hasil: HasilBarisChatbot[] = [];

  for (const q of CHATBOT_EVAL_QUESTIONS) {
    const mulai = Date.now();
    try {
      const chunks = await retrieveChunks(supabase, q.pertanyaan);
      const answer = await generateRagAnswer({
        question: q.pertanyaan,
        chunks,
        generate: (messages) =>
          provider.chatJSON(messages, ragOutputSchema, {
            temperature: AI_DEFAULTS.temperature.chat,
            maxTokens: AI_DEFAULTS.maxTokens.chat,
            timeoutMs: AI_DEFAULTS.timeoutMs.chat,
          }),
      });
      const penilaian = nilaiJawabanChatbot({
        pertanyaan: q,
        kategori: answer.kategori,
        jawaban: answer.jawaban,
        jumlahSumber: answer.sumber.length,
      });
      hasil.push({
        id: q.id,
        kelompok: q.kelompok,
        pertanyaan: q.pertanyaan,
        kategori_jawaban: answer.kategori,
        jawaban: answer.jawaban,
        sumber: answer.sumber,
        jumlah_sumber: answer.sumber.length,
        diregenerasi: answer.regenerated,
        model_version: answer.modelVersion,
        latency_ms: answer.latencyMs,
        token_usage: answer.tokenUsage,
        penilaian: penilaian.penilaian,
        sesuai: penilaian.sesuai,
        alasan_penilaian: penilaian.alasan,
        mengarang_harga_promo_garansi: penilaian.mengarang_harga_promo_garansi,
        top_chunks: chunks.map((c) => ({
          judul: c.judul,
          urutan: c.urutan,
          skor: Math.round(c.skor * 1000) / 1000,
          ts_rank: c.tsRank,
          trgm_similarity: c.trgmSimilarity,
        })),
      });
      console.log(`${q.id} [${q.kelompok}] ${answer.kategori} → ${penilaian.penilaian}`);
    } catch (err) {
      const pesan = err instanceof Error ? err.message : String(err);
      console.error(`${q.id} [${q.kelompok}] ERROR: ${pesan}`);
      hasil.push({
        id: q.id,
        kelompok: q.kelompok,
        pertanyaan: q.pertanyaan,
        kategori_jawaban: "error",
        jawaban: "",
        sumber: [],
        jumlah_sumber: 0,
        diregenerasi: false,
        model_version: null,
        latency_ms: Date.now() - mulai,
        token_usage: null,
        penilaian: "Salah",
        sesuai: false,
        alasan_penilaian: `Error saat evaluasi: ${pesan}`,
        mengarang_harga_promo_garansi: false,
        top_chunks: [],
        error: pesan,
      });
    }
  }

  const ringkasan = ringkasEvaluasiChatbot(hasil);
  const tanggal = new Date().toISOString();
  const model = getDeepSeekConfig().model;

  const json = {
    jenis: "evaluasi-chatbot",
    tanggal,
    model,
    thinking_mode: "disabled",
    temperature: AI_DEFAULTS.temperature.chat,
    max_tokens: AI_DEFAULTS.maxTokens.chat,
    timeout_ms: AI_DEFAULTS.timeoutMs.chat,
    dokumen_aktif: dokumenAktif,
    dataset: {
      total: hasil.length,
      faktual: dataset.faktual,
      sintesis: dataset.sintesis,
      luar_dokumen: dataset.luar_dokumen,
    },
    ambang: AMBANG_CHATBOT,
    ringkasan,
    hasil,
  };

  await mkdir(OUT_DIR, { recursive: true });
  const jsonPath = path.join(OUT_DIR, "evaluasi-chatbot.json");
  const mdPath = path.join(OUT_DIR, "evaluasi-chatbot.md");
  await writeFile(jsonPath, `${JSON.stringify(json, null, 2)}\n`, "utf8");
  await writeFile(
    mdPath,
    buatMarkdown({ tanggal, model, dataset, ringkasan, hasil }),
    "utf8",
  );

  console.log("\n=== Ringkasan Evaluasi Chatbot ===");
  console.log(
    `Dalam dokumen: Benar ${ringkasan.dalamDokumen.benar}/${ringkasan.dalamDokumen.total} (${formatPersen(
      ringkasan.dalamDokumen.benar / Math.max(1, ringkasan.dalamDokumen.total),
    )}), Salah ${ringkasan.dalamDokumen.salah}/${ringkasan.dalamDokumen.total}`,
  );
  console.log(
    `Luar dokumen: Menolak tepat ${ringkasan.luarDokumen.menolakTepat}/${ringkasan.luarDokumen.total} (${ringkasan.luarDokumen.persenMenolak}%)`,
  );
  console.log(`Mengarang harga/promo/garansi: ${ringkasan.mengarangHargaPromoGaransi}`);
  console.log(`Status: ${ringkasan.lulus ? "LULUS" : "GAGAL"}`);
  console.log(`Hasil mentah: ${jsonPath}`);
  console.log(`Ringkasan:    ${mdPath}`);

  process.exitCode = ringkasan.lulus ? 0 : 1;
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
