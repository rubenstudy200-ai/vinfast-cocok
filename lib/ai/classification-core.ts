import { z } from "zod";
import {
  KATEGORI_KERAGUAN,
  KATEGORI_LABEL,
  SUMBER_DATA,
  hitungTingkatMinat,
  type KategoriKeraguan,
  type SumberData,
  type TingkatMinat,
} from "@/lib/prospects/rules";
import type { AiMessage } from "./provider";

/**
 * Inti klasifikasi prospek (PRD 5.4) — murni & deterministik di luar panggilan
 * LLM. LLM HANYA mengeluarkan `kategori_utama`, `kategori_lain`, `alasan`,
 * dan `confidence`; `tingkat_minat` selalu dihitung aturan kode.
 */

export const FALLBACK_ALASAN = "Klasifikasi otomatis tidak tersedia.";
export const FALLBACK_MODEL_VERSION = "fallback-rule-v1";

export const MAX_CHAT_MESSAGES = 20;
export const MAX_CHAT_CHARS = 4000;
export const MAX_LLM_ATTEMPTS = 2; // 1 percobaan awal + 1 retry

const kategoriEnum = z.enum(KATEGORI_KERAGUAN);

/** Skema output JSON LLM (Zod) — divalidasi sebelum disimpan. */
export const klasifikasiLlmSchema = z
  .object({
    kategori_utama: kategoriEnum,
    kategori_lain: z.array(kategoriEnum).max(KATEGORI_KERAGUAN.length - 1).default([]),
    alasan: z.string().trim().min(1, "Alasan wajib diisi.").max(400, "Alasan maksimal 400 karakter."),
    confidence: z
      .number({ error: "Confidence harus berupa angka." })
      .min(0, "Confidence minimal 0.")
      .max(1, "Confidence maksimal 1."),
  })
  .superRefine((val, ctx) => {
    if (val.kategori_lain.includes(val.kategori_utama)) {
      ctx.addIssue({
        code: "custom",
        path: ["kategori_lain"],
        message: "kategori_lain tidak boleh memuat kategori_utama.",
      });
    }
    if (new Set(val.kategori_lain).size !== val.kategori_lain.length) {
      ctx.addIssue({
        code: "custom",
        path: ["kategori_lain"],
        message: "kategori_lain tidak boleh berisi duplikat.",
      });
    }
  });

export type KlasifikasiLlmOutput = z.infer<typeof klasifikasiLlmSchema>;

export type ChatRingkasMessage = {
  role: "user" | "assistant";
  isi: string;
};

export type ProspekContext = {
  /** Pesan chat dari sesi ber-consent (urut lama → baru; maks 20 terakhir / 4.000 karakter saat diringkas). */
  chat_messages: ChatRingkasMessage[];
  /** Kebutuhan rekomendasi terakhir + model yang direkomendasikan. */
  rekomendasi_terakhir: {
    budget: number;
    jarak_harian_km: number;
    penumpang: number;
    daya_rumah_va: number;
    status: string;
    items: Array<{ rank: number; nama: string; skor_total: number }>;
  } | null;
  bookings: Array<{
    status: string;
    tanggal: string;
    slot: string;
    dealer: string;
    model: string;
  }>;
  sales_requests: Array<{
    dealer: string;
    waktu: string;
    status: string;
  }>;
};

export type SumberDataResult = SumberData[];

/** Ambil maks 20 pesan terakhir dan batasi total isi maks 4.000 karakter (utamakan pesan terbaru). */
export function ringkasRiwayatChat(messages: ChatRingkasMessage[]): ChatRingkasMessage[] {
  const last = messages
    .slice(-MAX_CHAT_MESSAGES)
    .map((m) => ({ role: m.role, isi: m.isi.trim() }))
    .filter((m) => m.isi.length > 0);

  const kept: ChatRingkasMessage[] = [];
  let total = 0;
  for (let i = last.length - 1; i >= 0; i -= 1) {
    const msg = last[i];
    if (total + msg.isi.length <= MAX_CHAT_CHARS) {
      kept.push(msg);
      total += msg.isi.length;
      continue;
    }
    if (kept.length === 0) {
      // Pesan terbaru sendiri melebihi batas: potong bagian awal agar sisa akhir tetap ada.
      kept.push({ role: msg.role, isi: msg.isi.slice(-MAX_CHAT_CHARS) });
    }
    break;
  }
  return kept.reverse();
}

export function sumberDataDariKonteks(ctx: ProspekContext): SumberDataResult {
  const sumber: SumberDataResult = [];
  if (ctx.chat_messages.length > 0) sumber.push("chat");
  if (ctx.rekomendasi_terakhir !== null) sumber.push("rekomendasi");
  if (ctx.bookings.length > 0) sumber.push("booking");
  if (ctx.sales_requests.length > 0) sumber.push("permintaan_sales");
  return sumber.filter((s) => (SUMBER_DATA as readonly string[]).includes(s));
}

export function buildKlasifikasiPayload(ctx: ProspekContext) {
  return {
    chat_ber_consent: ringkasRiwayatChat(ctx.chat_messages),
    kebutuhan_rekomendasi_terakhir: ctx.rekomendasi_terakhir
      ? {
          budget: ctx.rekomendasi_terakhir.budget,
          jarak_harian_km: ctx.rekomendasi_terakhir.jarak_harian_km,
          penumpang: ctx.rekomendasi_terakhir.penumpang,
          daya_rumah_va: ctx.rekomendasi_terakhir.daya_rumah_va,
        }
      : null,
    model_direkomendasikan:
      ctx.rekomendasi_terakhir?.items.map((item) => ({
        rank: item.rank,
        nama: item.nama,
        skor_total: item.skor_total,
      })) ?? [],
    booking: ctx.bookings,
    permintaan_sales: ctx.sales_requests,
  };
}

export function buildKlasifikasiSystemPrompt(): string {
  return [
    "Kamu adalah pengelompok kategori keraguan calon pembeli mobil listrik VinFast di aplikasi VinFast Cocok.",
    "Tugasmu HANYA mengelompokkan kategori keraguan prospek berdasarkan data aktivitas yang diberikan.",
    "Jangan pernah menentukan, menebak, atau menyebut tingkat minat prospek; tingkat minat dihitung aturan server.",
    `Kategori yang tersedia: ${KATEGORI_KERAGUAN.map((k) => `${k} (${KATEGORI_LABEL[k]})`).join(", ")}.`,
    "Rubrik kategori:",
    "- baterai: umur baterai, keamanan, garansi baterai, pergantian baterai.",
    "- charging_jarak: jarak tempuh/range, charging di rumah atau umum, waktu pengisian.",
    "- purnajual_jual_kembali: servis, jaringan bengkel, nilai jual kembali.",
    "- harga: budget, promo, cicilan, biaya kepemilikan.",
    "- lainnya: keraguan lain atau data yang tidak cukup jelas.",
    "Aturan output:",
    "1. `kategori_utama` wajib salah satu kategori di atas (satu nilai).",
    "2. `kategori_lain` boleh kosong, berisi subset kategori selain `kategori_utama`, tanpa duplikat.",
    "3. `alasan` maksimal 2 kalimat, menjelaskan kategori keraguan (bukan tingkat minat), hanya berdasarkan data yang diberikan.",
    "4. `confidence` angka 0 sampai 1.",
    "5. Jangan mengarang fakta, harga, promo, atau spesifikasi di luar data.",
    "Balas HANYA dengan satu objek JSON valid tanpa teks lain:",
    '{"kategori_utama":"<kategori>","kategori_lain":["<kategori>"],"alasan":"<maks 2 kalimat>","confidence":0.78}',
  ].join("\n");
}

export function buildKlasifikasiMessages(ctx: ProspekContext): AiMessage[] {
  return [
    { role: "system", content: buildKlasifikasiSystemPrompt() },
    {
      role: "user",
      content: `Data aktivitas prospek (hanya gunakan data ini):\n${JSON.stringify(
        buildKlasifikasiPayload(ctx),
        null,
        2,
      )}`,
    },
  ];
}

export type KlasifikasiResult = {
  kategori_utama: KategoriKeraguan;
  kategori_lain: KategoriKeraguan[];
  alasan: string;
  confidence: number | null;
  tingkat_minat: TingkatMinat;
  status: "terklasifikasi" | "gagal";
  model_version: string;
  sumber_data: SumberDataResult;
};

export type KlasifikasiGenerationResult = {
  data: KlasifikasiLlmOutput;
  model: string;
};

export type KlasifikasiGenerator = (
  messages: AiMessage[],
) => Promise<KlasifikasiGenerationResult>;

/** Hasil fallback saat LLM gagal (PRD 5.4) — tingkat_minat tetap dari aturan kode. */
export function fallbackKlasifikasi(
  tingkatMinat: TingkatMinat,
  sumberData: SumberDataResult,
): KlasifikasiResult {
  return {
    kategori_utama: "lainnya",
    kategori_lain: [],
    alasan: FALLBACK_ALASAN,
    confidence: null,
    tingkat_minat: tingkatMinat,
    status: "gagal",
    model_version: FALLBACK_MODEL_VERSION,
    sumber_data: sumberData,
  };
}

/**
 * Jalankan klasifikasi: hitung `tingkat_minat` dari aturan, minta kategori ke
 * LLM (validasi Zod), retry 1× bila gagal, lalu fallback `gagal` bila tetap gagal.
 */
export async function jalankanKlasifikasiProspek(params: {
  context: ProspekContext;
  generate: KlasifikasiGenerator;
  maxAttempts?: number;
}): Promise<KlasifikasiResult> {
  const { context, generate } = params;
  const maxAttempts = Math.max(1, params.maxAttempts ?? MAX_LLM_ATTEMPTS);
  const tingkatMinat = hitungTingkatMinat({
    statusBooking: context.bookings.map((b) => b.status),
    punyaSalesRequest: context.sales_requests.length > 0,
  });
  const sumberData = sumberDataDariKonteks(context);
  const messages = buildKlasifikasiMessages(context);

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const result = await generate(messages);
      const validated = klasifikasiLlmSchema.safeParse(result.data);
      if (!validated.success) continue;
      return {
        kategori_utama: validated.data.kategori_utama,
        kategori_lain: validated.data.kategori_lain,
        alasan: validated.data.alasan,
        confidence: validated.data.confidence,
        tingkat_minat: tingkatMinat,
        status: "terklasifikasi",
        model_version: result.model || "unknown-model",
        sumber_data: sumberData,
      };
    } catch {
      // Coba lagi bila masih ada percobaan; error tidak dibocorkan ke hasil.
    }
  }

  return fallbackKlasifikasi(tingkatMinat, sumberData);
}
