import "dotenv/config";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  klasifikasiLlmSchema,
  jalankanKlasifikasiProspek,
} from "../lib/ai/classification-core";
import { AI_DEFAULTS, getAiProvider, getDeepSeekConfig } from "../lib/ai/provider";
import {
  KLASIFIKASI_EVAL_CONTOH,
  type ContohKlasifikasi,
} from "../lib/eval/klasifikasi-contoh";
import {
  AMBANG_KLASIFIKASI,
  hitungMetrikKlasifikasi,
  type BarisEvaluasiKlasifikasi,
  type MetrikKlasifikasi,
} from "../lib/eval/klasifikasi-eval";
import { KATEGORI_KERAGUAN, KATEGORI_LABEL, type KategoriKeraguan } from "../lib/prospects/rules";

/**
 * Evaluasi klasifikasi prospek — 30 contoh berlabel manual (PRD 5.4, Langkah 10).
 *
 * LLM (DeepSeek JSON mode, thinking disabled, temperature 0.05, max_tokens 300,
 * retry 1× → fallback) HANYA menghasilkan kategori_utama, kategori_lain, alasan,
 * confidence. Tingkat minat tidak dievaluasi dari LLM (aturan kode diuji terpisah).
 *
 * Metrik: akurasi kategori_utama, macro-F1 kategori_utama, exact match himpunan
 * kategori. Ambang lulus: akurasi ≥ 80%, macro-F1 ≥ 0,75.
 * Output: docs/evaluasi/evaluasi-klasifikasi.json + .md.
 *
 * Pemakaian:
 *   npm run evaluasi:klasifikasi
 *   npm run evaluasi:klasifikasi -- --dry-run
 *   npm run evaluasi:klasifikasi -- --out docs/evaluasi
 */

const ROOT = path.resolve(__dirname, "..");
const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const outIdx = args.indexOf("--out");
const OUT_DIR =
  outIdx >= 0 && args[outIdx + 1]
    ? path.resolve(process.cwd(), args[outIdx + 1])
    : path.join(ROOT, "docs", "evaluasi");

type HasilBarisKlasifikasi = {
  id: string;
  skenario: string;
  label_kategori_utama: KategoriKeraguan;
  label_kategori_lain: KategoriKeraguan[];
  prediksi_kategori_utama: KategoriKeraguan;
  prediksi_kategori_lain: KategoriKeraguan[];
  kategori_utama_benar: boolean;
  exact_match_himpunan: boolean;
  prediksi_tingkat_minat: string;
  prediksi_status: "terklasifikasi" | "gagal";
  fallback: boolean;
  model_version: string;
  alasan: string;
  confidence: number | null;
};

function validasiDataset(contoh: ContohKlasifikasi[]) {
  if (contoh.length !== 30) {
    throw new Error(`Dataset harus 30 contoh; saat ini ${contoh.length}.`);
  }
  const ids = new Set<string>();
  const perKategori: Record<KategoriKeraguan, number> = {
    baterai: 0,
    charging_jarak: 0,
    purnajual_jual_kembali: 0,
    harga: 0,
    lainnya: 0,
  };
  let multiLabel = 0;
  for (const c of contoh) {
    if (ids.has(c.id)) throw new Error(`ID contoh duplikat: ${c.id}`);
    ids.add(c.id);
    perKategori[c.label_kategori_utama] += 1;
    if (c.label_kategori_lain.length > 0) multiLabel += 1;
    if (c.label_kategori_lain.includes(c.label_kategori_utama)) {
      throw new Error(`${c.id}: kategori_lain tidak boleh memuat kategori_utama.`);
    }
    if (new Set(c.label_kategori_lain).size !== c.label_kategori_lain.length) {
      throw new Error(`${c.id}: kategori_lain duplikat.`);
    }
    if (c.konteks.bookings.length === 0 && c.konteks.sales_requests.length === 0) {
      throw new Error(
        `${c.id}: contoh harus punya pemicu booking atau permintaan sales (sesuai PRD 5.4).`,
      );
    }
  }
  for (const k of KATEGORI_KERAGUAN) {
    if (perKategori[k] < 4) {
      throw new Error(`Kategori ${k} hanya ${perKategori[k]} contoh; minimal 4 (dataset tidak seimbang).`);
    }
  }
  return { perKategori, multiLabel };
}

function escapeMd(value: string): string {
  return value.replace(/\|/g, "\\|").replace(/\r?\n/g, " ").replace(/\s+/g, " ").trim();
}

function potong(value: string, max = 200): string {
  const clean = escapeMd(value);
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

function pct(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

function buatMarkdown(params: {
  tanggal: string;
  model: string;
  distribusi: Record<KategoriKeraguan, number>;
  multiLabel: number;
  metrik: MetrikKlasifikasi;
  hasil: HasilBarisKlasifikasi[];
  jumlahFallback: number;
}): string {
  const { tanggal, model, distribusi, multiLabel, metrik, hasil, jumlahFallback } = params;
  const status = (ok: boolean) => (ok ? "LULUS" : "GAGAL");
  const lines: string[] = [
    "# Evaluasi Klasifikasi Prospek — 30 Contoh",
    "",
    `- Tanggal: ${tanggal}`,
    `- Model: \`${model}\` (thinking mode: disabled, JSON mode)`,
    `- Konfigurasi: temperature ${AI_DEFAULTS.temperature.classification}, max_tokens ${AI_DEFAULTS.maxTokens.classification}, timeout ${AI_DEFAULTS.timeoutMs.classification} ms, retry 1× → fallback`,
    `- Dataset: ${hasil.length} contoh berlabel manual, ${multiLabel} contoh multi-label`,
    `- Distribusi label kategori utama: ${KATEGORI_KERAGUAN.map((k) => `${k} ${distribusi[k]}`).join(", ")}`,
    `- Fallback LLM gagal (status gagal): ${jumlahFallback}/${hasil.length}`,
    "- Catatan: LLM hanya dievaluasi pada kategori; tingkat minat dihitung aturan kode dan diuji unit test terpisah.",
    "",
    "## Ringkasan Metrik",
    "",
    "| Metrik | Hasil | Ambang lulus | Status |",
    "|---|---|---|---|",
    `| Akurasi kategori_utama | ${pct(metrik.akurasiKategoriUtama)} (${metrik.benarKategoriUtama}/${metrik.total}) | ≥ 80% | ${status(metrik.lulusAkurasi)} |`,
    `| Macro-F1 kategori_utama | ${metrik.macroF1.toFixed(3)} | ≥ 0,75 | ${status(metrik.lulusMacroF1)} |`,
    `| Exact match himpunan kategori | ${pct(metrik.exactMatchHimpunan)} (${metrik.jumlahExactMatch}/${metrik.total}) | dilaporkan | — |`,
    "",
    `**Kesimpulan: ${status(metrik.lulus)}**`,
    "",
    "## Metrik per Kategori Utama",
    "",
    "| Kategori | Support | Precision | Recall | F1 |",
    "|---|---|---|---|---|",
  ];

  for (const k of KATEGORI_KERAGUAN) {
    const m = metrik.perKategori[k];
    lines.push(
      `| ${KATEGORI_LABEL[k]} (\`${k}\`) | ${m.support} | ${m.precision.toFixed(3)} | ${m.recall.toFixed(3)} | ${m.f1.toFixed(3)} |`,
    );
  }

  lines.push(
    "",
    "## Confusion Matrix (baris = label, kolom = prediksi)",
    "",
    `| Aktual \\ Prediksi | ${KATEGORI_KERAGUAN.join(" | ")} |`,
    `|---|${KATEGORI_KERAGUAN.map(() => "---").join("|")}|`,
  );
  for (const aktual of KATEGORI_KERAGUAN) {
    const row = KATEGORI_KERAGUAN.map((pred) => metrik.confusion[aktual]?.[pred] ?? 0);
    lines.push(`| ${aktual} | ${row.join(" | ")} |`);
  }

  lines.push(
    "",
    "## Hasil per Contoh",
    "",
    "| ID | Skenario | Label utama | Prediksi utama | Label lain | Prediksi lain | Exact set | Status | Alasan prediksi |",
    "|---|---|---|---|---|---|---|---|---|",
  );
  for (const r of hasil) {
    lines.push(
      `| ${r.id} | ${potong(r.skenario, 80)} | ${r.label_kategori_utama} | ${r.prediksi_kategori_utama} | ${r.label_kategori_lain.join(", ") || "—"} | ${r.prediksi_kategori_lain.join(", ") || "—"} | ${r.exact_match_himpunan ? "Ya" : "Tidak"} | ${r.prediksi_status} | ${potong(r.alasan, 120)} |`,
    );
  }

  lines.push(
    "",
    "## Catatan",
    "",
    "- Exact match himpunan kategori membandingkan `{kategori_utama} ∪ kategori_lain` prediksi dengan label manual; ini dilaporkan sebagai metrik tambahan, bukan ambang lulus.",
    "- Jika status `gagal`, berarti LLM gagal/retry habis dan aplikasi memakai fallback (`kategori_utama = lainnya`, `model_version = fallback-rule-v1`); hasil fallback tetap dihitung sebagai prediksi.",
    "- Hasil mentah lengkap tersimpan di `evaluasi-klasifikasi.json`.",
    "",
  );
  return lines.join("\n");
}

async function main() {
  const { perKategori, multiLabel } = validasiDataset(KLASIFIKASI_EVAL_CONTOH);

  if (dryRun) {
    console.log("DRY-RUN evaluasi klasifikasi — dataset valid, tidak memanggil layanan.");
    console.log(`Total ${KLASIFIKASI_EVAL_CONTOH.length} contoh, ${multiLabel} multi-label.`);
    console.log(
      `Distribusi kategori utama: ${KATEGORI_KERAGUAN.map((k) => `${k}=${perKategori[k]}`).join(", ")}`,
    );
    for (const c of KLASIFIKASI_EVAL_CONTOH) {
      console.log(
        `- ${c.id} [${c.label_kategori_utama}${c.label_kategori_lain.length ? ` + ${c.label_kategori_lain.join(" + ")}` : ""}] ${c.skenario}`,
      );
    }
    return;
  }

  if (!process.env.DEEPSEEK_API_KEY?.trim()) {
    throw new Error(
      "DEEPSEEK_API_KEY belum diisi di .env. Isi terlebih dahulu, atau jalankan dengan --dry-run untuk memvalidasi dataset tanpa layanan.",
    );
  }

  const provider = getAiProvider();
  const hasil: HasilBarisKlasifikasi[] = [];

  for (const contoh of KLASIFIKASI_EVAL_CONTOH) {
    try {
      const result = await jalankanKlasifikasiProspek({
        context: contoh.konteks,
        generate: (messages) =>
          provider.chatJSON(messages, klasifikasiLlmSchema, {
            temperature: AI_DEFAULTS.temperature.classification,
            maxTokens: AI_DEFAULTS.maxTokens.classification,
            timeoutMs: AI_DEFAULTS.timeoutMs.classification,
          }),
      });

      const setLabel = new Set<string>([
        contoh.label_kategori_utama,
        ...contoh.label_kategori_lain,
      ]);
      const setPrediksi = new Set<string>([
        result.kategori_utama,
        ...result.kategori_lain,
      ]);
      const exact =
        setLabel.size === setPrediksi.size &&
        [...setLabel].every((item) => setPrediksi.has(item));
      const benarUtama = result.kategori_utama === contoh.label_kategori_utama;

      hasil.push({
        id: contoh.id,
        skenario: contoh.skenario,
        label_kategori_utama: contoh.label_kategori_utama,
        label_kategori_lain: contoh.label_kategori_lain,
        prediksi_kategori_utama: result.kategori_utama,
        prediksi_kategori_lain: result.kategori_lain,
        kategori_utama_benar: benarUtama,
        exact_match_himpunan: exact,
        prediksi_tingkat_minat: result.tingkat_minat,
        prediksi_status: result.status,
        fallback: result.status === "gagal",
        model_version: result.model_version,
        alasan: result.alasan,
        confidence: result.confidence,
      });
      console.log(
        `${contoh.id} label=${contoh.label_kategori_utama} prediksi=${result.kategori_utama} ${benarUtama ? "BENAR" : "SALAH"}${result.status === "gagal" ? " (fallback)" : ""}`,
      );
    } catch (err) {
      // Pipeline seharusnya tidak melempar; jaga-jaga bila error tak terduga.
      const pesan = err instanceof Error ? err.message : String(err);
      console.error(`${contoh.id} ERROR: ${pesan}`);
      hasil.push({
        id: contoh.id,
        skenario: contoh.skenario,
        label_kategori_utama: contoh.label_kategori_utama,
        label_kategori_lain: contoh.label_kategori_lain,
        prediksi_kategori_utama: "lainnya",
        prediksi_kategori_lain: [],
        kategori_utama_benar: contoh.label_kategori_utama === "lainnya",
        exact_match_himpunan: false,
        prediksi_tingkat_minat: "rendah",
        prediksi_status: "gagal",
        fallback: true,
        model_version: "error",
        alasan: `Error saat evaluasi: ${pesan}`,
        confidence: null,
      });
    }
  }

  const barisMetrik: BarisEvaluasiKlasifikasi[] = hasil.map((r) => ({
    aktual: r.label_kategori_utama,
    prediksi: r.prediksi_kategori_utama,
    aktualLain: r.label_kategori_lain,
    prediksiLain: r.prediksi_kategori_lain,
  }));
  const metrik = hitungMetrikKlasifikasi(barisMetrik);
  const jumlahFallback = hasil.filter((r) => r.fallback).length;
  const tanggal = new Date().toISOString();
  const model = getDeepSeekConfig().model;

  const json = {
    jenis: "evaluasi-klasifikasi",
    tanggal,
    model,
    thinking_mode: "disabled",
    json_mode: true,
    temperature: AI_DEFAULTS.temperature.classification,
    max_tokens: AI_DEFAULTS.maxTokens.classification,
    timeout_ms: AI_DEFAULTS.timeoutMs.classification,
    retry: 1,
    dataset: {
      total: hasil.length,
      multi_label: multiLabel,
      distribusi_kategori_utama: perKategori,
    },
    ambang: AMBANG_KLASIFIKASI,
    metrik,
    jumlah_fallback: jumlahFallback,
    hasil,
  };

  await mkdir(OUT_DIR, { recursive: true });
  const jsonPath = path.join(OUT_DIR, "evaluasi-klasifikasi.json");
  const mdPath = path.join(OUT_DIR, "evaluasi-klasifikasi.md");
  await writeFile(jsonPath, `${JSON.stringify(json, null, 2)}\n`, "utf8");
  await writeFile(
    mdPath,
    buatMarkdown({
      tanggal,
      model,
      distribusi: perKategori,
      multiLabel,
      metrik,
      hasil,
      jumlahFallback,
    }),
    "utf8",
  );

  console.log("\n=== Ringkasan Evaluasi Klasifikasi ===");
  console.log(
    `Akurasi kategori_utama: ${pct(metrik.akurasiKategoriUtama)} (${metrik.benarKategoriUtama}/${metrik.total}) — ambang ≥ 80% — ${metrik.lulusAkurasi ? "LULUS" : "GAGAL"}`,
  );
  console.log(
    `Macro-F1 kategori_utama: ${metrik.macroF1.toFixed(3)} — ambang ≥ 0,75 — ${metrik.lulusMacroF1 ? "LULUS" : "GAGAL"}`,
  );
  console.log(
    `Exact match himpunan kategori: ${pct(metrik.exactMatchHimpunan)} (${metrik.jumlahExactMatch}/${metrik.total})`,
  );
  console.log(`Fallback LLM gagal: ${jumlahFallback}/${hasil.length}`);
  console.log(`Status: ${metrik.lulus ? "LULUS" : "GAGAL"}`);
  console.log(`Hasil mentah: ${jsonPath}`);
  console.log(`Ringkasan:    ${mdPath}`);

  process.exitCode = metrik.lulus ? 0 : 1;
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
