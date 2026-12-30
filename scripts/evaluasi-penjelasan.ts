import "dotenv/config";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  explainRecommendations,
  recommendationExplanationSchema,
} from "../lib/ai/recommendation-explanation";
import { AI_DEFAULTS, getAiProvider, getDeepSeekConfig } from "../lib/ai/provider";
import {
  SKENARIO_PENJELASAN,
  nilaiPenjelasan,
  type PenilaianPenjelasan,
} from "../lib/eval/penjelasan-skenario";
import {
  recommendModels,
  round2,
  type CarModelForScoring,
  type ScoredModel,
} from "../lib/scoring/recommend";
import { createAdminClient } from "../lib/supabase/admin";
import { formatRupiah } from "../lib/utils/format";

/**
 * Evaluasi penjelasan rekomendasi — 10 skenario profil ekstrem (PRD 5.3 & 9.2).
 * Skor dihitung aturan `recommendModels`; LLM hanya menjelaskan.
 * Kriteria lulus per skenario: tidak ada angka/klaim bertentangan dengan data,
 * menyebut faktor pembeda utama, bahasa Indonesia benar.
 * Lulus keseluruhan: ≥ 9/10 skenario lulus dan 0 pelanggaran fakta.
 *
 * Pemakaian:
 *   npm run evaluasi:penjelasan
 *   npm run evaluasi:penjelasan -- --dry-run
 */

const ROOT = path.resolve(__dirname, "..");
const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const outIdx = args.indexOf("--out");
const OUT_DIR =
  outIdx >= 0 && args[outIdx + 1]
    ? path.resolve(process.cwd(), args[outIdx + 1])
    : path.join(ROOT, "docs", "evaluasi");

type HasilBaris = {
  id: string;
  nama: string;
  input: (typeof SKENARIO_PENJELASAN)[number]["input"];
  status: "ok" | "tidak_ada_model";
  model_teratas: Array<{
    rank: number;
    model_id: string;
    nama: string;
    skor_total: number;
    flags: string[];
    alasan: string;
  }>;
  pesan: string | null;
  sumber_alasan: "llm" | "template";
  model_version: string | null;
  token_usage: unknown;
  latency_ms: number;
  penilaian: PenilaianPenjelasan;
};

function factsFor(input: unknown, items: ScoredModel[]) {
  return {
    profil: input,
    model: items.map((item) => ({
      model_id: item.model.id,
      nama: item.model.nama,
      varian: item.model.varian,
      harga_otr: item.model.harga_otr,
      harga_tanpa_baterai: item.model.harga_tanpa_baterai ?? null,
      jarak_tempuh_km: item.model.jarak_tempuh_km,
      standar_jarak: item.model.standar_jarak ?? "NEDC",
      kursi: item.model.kursi,
      baterai_kwh: item.model.baterai_kwh,
      daya_ac_kw: item.model.daya_ac_kw,
      daya_dc_kw: item.model.daya_dc_kw ?? null,
      skor: {
        total: item.skor_total,
        budget: item.skor_budget,
        jarak: item.skor_jarak,
        penumpang: item.skor_penumpang,
        daya: item.skor_daya,
      },
      flags: item.flags,
      perhitungan: {
        daya_rumah_usable_kw: round2(item.perhitungan.usable_kw),
        efisiensi_km_per_kwh:
          item.perhitungan.efisiensi_km_per_kwh === null
            ? null
            : round2(item.perhitungan.efisiensi_km_per_kwh),
        daya_efektif_kw:
          item.perhitungan.daya_efektif_kw === null
            ? null
            : round2(item.perhitungan.daya_efektif_kw),
        estimasi_jam_isi:
          item.perhitungan.jam_isi === null ? null : round2(item.perhitungan.jam_isi),
      },
    })),
  };
}

function buatMarkdown(params: {
  tanggal: string;
  model: string;
  hasil: HasilBaris[];
  ringkasan: {
    total: number;
    lulus: number;
    gagal: number;
    pelanggaran_fakta: number;
    persen_lulus: number;
    lulus_ambang: boolean;
  };
}): string {
  const { tanggal, model, hasil, ringkasan } = params;
  const lines: string[] = [
    "# Evaluasi Penjelasan Rekomendasi - 10 Skenario",
    "",
    `- Tanggal: ${tanggal}`,
    `- Model: \`${model}\` (thinking mode: disabled)`,
    `- Konfigurasi: temperature ${AI_DEFAULTS.temperature.explanation}, max_tokens ${AI_DEFAULTS.maxTokens.explanation}, timeout ${AI_DEFAULTS.timeoutMs.explanation} ms`,
    "- Metode: skor aturan `recommendModels` lalu penjelasan LLM (`explainRecommendations`), validasi angka terhadap data & faktor pembeda",
    "",
    "## Ringkasan",
    "",
    "| Metrik | Hasil | Ambang | Status |",
    "|---|---|---|---|",
    `| Skenario lulus | ${ringkasan.lulus}/${ringkasan.total} (${ringkasan.persen_lulus}%) | ≥ 90% (≥ 9/10) | ${ringkasan.lulus_ambang ? "LULUS" : "GAGAL"} |`,
    `| Pelanggaran fakta (angka/klaim bertentangan) | ${ringkasan.pelanggaran_fakta} | 0 | ${ringkasan.pelanggaran_fakta === 0 ? "LULUS" : "GAGAL"} |`,
    "",
    `**Kesimpulan: ${ringkasan.lulus_ambang && ringkasan.pelanggaran_fakta === 0 ? "LULUS" : "GAGAL"}**`,
    "",
    "## Hasil per Skenario",
    "",
    "| ID | Skenario | Status | Model Teratas | Sumber | Faktor | Bahasa | Pelanggaran Fakta | Lulus |",
    "|---|---|---|---|---|---|---|---|---|",
  ];
  for (const r of hasil) {
    const models =
      r.status === "tidak_ada_model"
        ? "-"
        : r.model_teratas
            .map((m) => `#${m.rank} ${m.nama} (${m.skor_total})`)
            .join("; ");
    lines.push(
      `| ${r.id} | ${r.nama} | ${r.status} | ${models} | ${r.sumber_alasan} | ${r.penilaian.faktor_ok ? "Ya" : "Tidak"} | ${r.penilaian.bahasa_ok ? "Ya" : "Tidak"} | ${r.penilaian.pelanggaran_fakta.length === 0 ? "-" : r.penilaian.pelanggaran_fakta.join("; ")} | ${r.penilaian.lulus ? "LULUS" : "GAGAL"} |`,
    );
  }
  lines.push("", "## Detail Alasan per Skenario", "");
  for (const r of hasil) {
    lines.push(`### ${r.id} — ${r.nama}`, "");
    lines.push(
      `Profil: budget ${formatRupiah(r.input.budget)}, jarak ${r.input.jarak_harian_km} km/hari, ${r.input.penumpang} penumpang, daya ${r.input.daya_rumah_va} VA.`,
    );
    lines.push("");
    if (r.status === "tidak_ada_model") {
      lines.push(`- Status: \`tidak_ada_model\` — ${r.pesan ?? ""}`);
    } else {
      for (const m of r.model_teratas) {
        lines.push(`- **#${m.rank} ${m.nama}** (skor ${m.skor_total}):`);
        for (const line of m.alasan.split(/\r?\n/)) {
          if (line.trim()) lines.push(`  ${line.trim()}`);
        }
      }
    }
    lines.push("");
  }
  return lines.join("\n");
}

async function main() {
  if (SKENARIO_PENJELASAN.length !== 10) {
    throw new Error(`Dataset harus 10 skenario; saat ini ${SKENARIO_PENJELASAN.length}.`);
  }
  const ids = new Set(SKENARIO_PENJELASAN.map((s) => s.id));
  if (ids.size !== SKENARIO_PENJELASAN.length) {
    throw new Error("ID skenario duplikat.");
  }

  if (dryRun) {
    console.log(`Dataset valid: ${SKENARIO_PENJELASAN.length} skenario.`);
    for (const s of SKENARIO_PENJELASAN) console.log(`${s.id} ${s.nama}`);
    return;
  }

  const missing = ["DEEPSEEK_API_KEY", "NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"].filter(
    (key) => !process.env[key]?.trim(),
  );
  if (missing.length > 0) {
    throw new Error(`Env belum lengkap: ${missing.join(", ")}. Isi .env terlebih dahulu.`);
  }

  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("car_models")
    .select(
      "id, slug, nama, varian, harga_otr, harga_tanpa_baterai, kursi, jarak_tempuh_km, standar_jarak, baterai_kwh, daya_ac_kw, daya_dc_kw, aktif",
    )
    .eq("aktif", true);
  if (error) throw new Error(`Gagal membaca car_models: ${error.message}`);
  const models = (data ?? []) as unknown as CarModelForScoring[];
  if (models.length === 0) throw new Error("Belum ada model aktif untuk dievaluasi.");

  const provider = getAiProvider();
  const hasil: HasilBaris[] = [];

  for (const s of SKENARIO_PENJELASAN) {
    const mulai = Date.now();
    const scoring = recommendModels(models, s.input);
    if (scoring.status === "tidak_ada_model") {
      const pesan = scoring.pesan ?? "";
      const penilaian = nilaiPenjelasan({
        alasan: [pesan],
        fakta: { profil: s.input, harga_termurah: scoring.harga_termurah },
        faktorWajib: s.faktor_wajib,
      });
      hasil.push({
        id: s.id,
        nama: s.nama,
        input: s.input,
        status: "tidak_ada_model",
        model_teratas: [],
        pesan,
        sumber_alasan: "template",
        model_version: null,
        token_usage: null,
        latency_ms: Date.now() - mulai,
        penilaian,
      });
      console.log(`${s.id} ${s.nama}: tidak_ada_model -> ${penilaian.lulus ? "LULUS" : "GAGAL"}`);
      continue;
    }

    const explanation = await explainRecommendations({
      input: s.input,
      items: scoring.items,
      generate: (messages) =>
        provider.chatJSON(messages, recommendationExplanationSchema, {
          temperature: AI_DEFAULTS.temperature.explanation,
          maxTokens: AI_DEFAULTS.maxTokens.explanation,
          timeoutMs: AI_DEFAULTS.timeoutMs.explanation,
        }),
    });

    const alasanList = scoring.items.map((item) => explanation.alasan[item.model.id] ?? "");
    const penilaian = nilaiPenjelasan({
      alasan: alasanList,
      fakta: factsFor(s.input, scoring.items),
      faktorWajib: s.faktor_wajib,
    });

    hasil.push({
      id: s.id,
      nama: s.nama,
      input: s.input,
      status: "ok",
      model_teratas: scoring.items.map((item, index) => ({
        rank: index + 1,
        model_id: item.model.id,
        nama: item.model.varian ? `${item.model.nama} ${item.model.varian}` : item.model.nama,
        skor_total: item.skor_total,
        flags: item.flags,
        alasan: explanation.alasan[item.model.id] ?? "",
      })),
      pesan: null,
      sumber_alasan: explanation.sumber,
      model_version: explanation.modelVersion,
      token_usage: explanation.tokenUsage,
      latency_ms: Date.now() - mulai,
      penilaian,
    });
    console.log(
      `${s.id} ${s.nama}: ${explanation.sumber} -> ${penilaian.lulus ? "LULUS" : "GAGAL"}${
        penilaian.pelanggaran_fakta.length ? ` (${penilaian.pelanggaran_fakta.join("; ")})` : ""
      }`,
    );
  }

  const total = hasil.length;
  const lulus = hasil.filter((h) => h.penilaian.lulus).length;
  const pelanggaran = hasil.reduce((n, h) => n + h.penilaian.pelanggaran_fakta.length, 0);
  const ringkasan = {
    total,
    lulus,
    gagal: total - lulus,
    pelanggaran_fakta: pelanggaran,
    persen_lulus: Math.round((lulus / total) * 1000) / 10,
    lulus_ambang: lulus / total >= 0.9,
  };
  const lulusTotal = ringkasan.lulus_ambang && ringkasan.pelanggaran_fakta === 0;
  const tanggal = new Date().toISOString();
  const model = getDeepSeekConfig().model;

  const json = {
    jenis: "evaluasi-penjelasan-rekomendasi",
    tanggal,
    model,
    thinking_mode: "disabled",
    temperature: AI_DEFAULTS.temperature.explanation,
    max_tokens: AI_DEFAULTS.maxTokens.explanation,
    timeout_ms: AI_DEFAULTS.timeoutMs.explanation,
    jumlah_model_aktif: models.length,
    ambang: { min_lulus: 0.9, maks_pelanggaran_fakta: 0 },
    ringkasan: { ...ringkasan, lulus_total: lulusTotal },
    hasil,
  };

  await mkdir(OUT_DIR, { recursive: true });
  const jsonPath = path.join(OUT_DIR, "evaluasi-penjelasan.json");
  const mdPath = path.join(OUT_DIR, "evaluasi-penjelasan.md");
  await writeFile(jsonPath, `${JSON.stringify(json, null, 2)}\n`, "utf8");
  await writeFile(mdPath, buatMarkdown({ tanggal, model, hasil, ringkasan }), "utf8");

  console.log("\n=== Ringkasan Evaluasi Penjelasan Rekomendasi ===");
  console.log(`Skenario lulus: ${ringkasan.lulus}/${total} (${ringkasan.persen_lulus}%) — ambang ≥ 90% — ${ringkasan.lulus_ambang ? "LULUS" : "GAGAL"}`);
  console.log(`Pelanggaran fakta: ${ringkasan.pelanggaran_fakta} — ambang 0 — ${ringkasan.pelanggaran_fakta === 0 ? "LULUS" : "GAGAL"}`);
  console.log(`Status: ${lulusTotal ? "LULUS" : "GAGAL"}`);
  console.log(`Hasil mentah: ${jsonPath}`);
  console.log(`Ringkasan:    ${mdPath}`);

  process.exitCode = lulusTotal ? 0 : 1;
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
