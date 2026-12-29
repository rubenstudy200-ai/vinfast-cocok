import { describe, expect, it } from "vitest";
import type { AiMessage } from "@/lib/ai/provider";
import { AI_DEFAULTS } from "@/lib/ai/provider";
import {
  FALLBACK_ALASAN,
  FALLBACK_MODEL_VERSION,
  buildKlasifikasiMessages,
  buildKlasifikasiPayload,
  buildKlasifikasiSystemPrompt,
  fallbackKlasifikasi,
  jalankanKlasifikasiProspek,
  klasifikasiLlmSchema,
  ringkasRiwayatChat,
  sumberDataDariKonteks,
  type ChatRingkasMessage,
  type KlasifikasiGenerationResult,
  type KlasifikasiGenerator,
  type ProspekContext,
} from "@/lib/ai/classification-core";
import {
  KATEGORI_KERAGUAN,
  KATEGORI_LABEL,
  TINGKAT_MINAT_BADGE,
  prioritasTingkatMinat,
  hitungTingkatMinat,
  isKategoriKeraguan,
  isTingkatMinat,
} from "@/lib/prospects/rules";

describe("aturan tingkat_minat (12 skenario PRD 5.4)", () => {
  it("1. booking diajukan → tinggi", () => {
    expect(hitungTingkatMinat({ statusBooking: ["diajukan"], punyaSalesRequest: false })).toBe(
      "tinggi",
    );
  });

  it("2. booking dikonfirmasi → tinggi", () => {
    expect(
      hitungTingkatMinat({ statusBooking: ["dikonfirmasi"], punyaSalesRequest: false }),
    ).toBe("tinggi");
  });

  it("3. booking selesai → tinggi", () => {
    expect(hitungTingkatMinat({ statusBooking: ["selesai"], punyaSalesRequest: false })).toBe(
      "tinggi",
    );
  });

  it("4. booking batal tanpa sales_requests → rendah", () => {
    expect(hitungTingkatMinat({ statusBooking: ["batal"], punyaSalesRequest: false })).toBe(
      "rendah",
    );
  });

  it("5. booking batal + sales_requests → sedang", () => {
    expect(hitungTingkatMinat({ statusBooking: ["batal"], punyaSalesRequest: true })).toBe(
      "sedang",
    );
  });

  it("6. sales_requests saja (status baru) → sedang", () => {
    expect(hitungTingkatMinat({ statusBooking: [], punyaSalesRequest: true })).toBe("sedang");
  });

  it("7. sales_requests saja (status ditindaklanjuti, tetap terhitung) → sedang", () => {
    // Aturan tidak membedakan status sales_requests; keberadaan baris sudah cukup.
    expect(hitungTingkatMinat({ statusBooking: [], punyaSalesRequest: true })).toBe("sedang");
  });

  it("8. rekomendasi ok dan/atau chat ber-consent tanpa booking/request → rendah", () => {
    // Rekomendasi & chat tidak memengaruhi aturan; hanya booking & sales_requests yang dibaca.
    expect(hitungTingkatMinat({ statusBooking: [], punyaSalesRequest: false })).toBe("rendah");
  });

  it("9. booking batal + sales_requests (status apa pun) → sedang, bukan tinggi", () => {
    expect(
      hitungTingkatMinat({ statusBooking: ["batal", "batal"], punyaSalesRequest: true }),
    ).toBe("sedang");
  });

  it("10. campuran booking diajukan & batal tetap tinggi", () => {
    expect(
      hitungTingkatMinat({ statusBooking: ["batal", "diajukan"], punyaSalesRequest: true }),
    ).toBe("tinggi");
  });

  it("11. hitung ulang dikonfirmasi → selesai tetap tinggi", () => {
    const sebelum = hitungTingkatMinat({ statusBooking: ["dikonfirmasi"], punyaSalesRequest: false });
    const sesudah = hitungTingkatMinat({ statusBooking: ["selesai"], punyaSalesRequest: false });
    expect(sebelum).toBe("tinggi");
    expect(sesudah).toBe("tinggi");
  });

  it("12. hitung ulang dikonfirmasi → batal tanpa request menjadi rendah, lalu sales_requests menjadi sedang", () => {
    const dikonfirmasi = hitungTingkatMinat({
      statusBooking: ["dikonfirmasi"],
      punyaSalesRequest: false,
    });
    const batal = hitungTingkatMinat({ statusBooking: ["batal"], punyaSalesRequest: false });
    const batalPlusRequest = hitungTingkatMinat({
      statusBooking: ["batal"],
      punyaSalesRequest: true,
    });
    expect(dikonfirmasi).toBe("tinggi");
    expect(batal).toBe("rendah");
    expect(batalPlusRequest).toBe("sedang");
  });

  it("tanpa data apa pun → rendah", () => {
    expect(hitungTingkatMinat({ statusBooking: [], punyaSalesRequest: false })).toBe("rendah");
  });

  it("urutan prioritas prospek: tinggi → sedang → rendah → belum terklasifikasi", () => {
    expect(prioritasTingkatMinat("tinggi")).toBeLessThan(prioritasTingkatMinat("sedang"));
    expect(prioritasTingkatMinat("sedang")).toBeLessThan(prioritasTingkatMinat("rendah"));
    expect(prioritasTingkatMinat("rendah")).toBeLessThan(prioritasTingkatMinat(null));
    expect(prioritasTingkatMinat(undefined)).toBe(3);
  });

  it("label & guard kategori/minat", () => {
    expect(KATEGORI_KERAGUAN).toEqual([
      "baterai",
      "charging_jarak",
      "purnajual_jual_kembali",
      "harga",
      "lainnya",
    ]);
    expect(KATEGORI_LABEL.baterai).toBe("Baterai");
    expect(Object.keys(TINGKAT_MINAT_BADGE)).toEqual(["tinggi", "sedang", "rendah"]);
    expect(isKategoriKeraguan("harga")).toBe(true);
    expect(isKategoriKeraguan("promo")).toBe(false);
    expect(isTingkatMinat("tinggi")).toBe(true);
    expect(isTingkatMinat("sangat")).toBe(false);
  });
});

describe("skema output JSON LLM", () => {
  const valid = {
    kategori_utama: "baterai",
    kategori_lain: ["charging_jarak"],
    alasan: "Menanyakan keamanan baterai dan waktu pengisian di rumah.",
    confidence: 0.78,
  };

  it("menerima output valid", () => {
    const parsed = klasifikasiLlmSchema.safeParse(valid);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.kategori_utama).toBe("baterai");
      expect(parsed.data.kategori_lain).toEqual(["charging_jarak"]);
    }
  });

  it("kategori_lain boleh kosong / tidak dikirim (default [])", () => {
    const a = klasifikasiLlmSchema.safeParse({ ...valid, kategori_lain: [] });
    expect(a.success).toBe(true);
    const { kategori_lain: _drop, ...withoutLain } = valid;
    void _drop;
    const b = klasifikasiLlmSchema.safeParse(withoutLain);
    expect(b.success).toBe(true);
    if (b.success) expect(b.data.kategori_lain).toEqual([]);
  });

  it("menolak kategori tidak dikenal", () => {
    expect(klasifikasiLlmSchema.safeParse({ ...valid, kategori_utama: "promo" }).success).toBe(
      false,
    );
    expect(
      klasifikasiLlmSchema.safeParse({ ...valid, kategori_lain: ["diskon"] }).success,
    ).toBe(false);
  });

  it("menolak kategori_lain yang memuat kategori_utama atau duplikat", () => {
    expect(
      klasifikasiLlmSchema.safeParse({
        ...valid,
        kategori_lain: ["baterai", "harga"],
      }).success,
    ).toBe(false);
    expect(
      klasifikasiLlmSchema.safeParse({
        ...valid,
        kategori_lain: ["harga", "harga"],
      }).success,
    ).toBe(false);
  });

  it("menolak alasan kosong/terlalu panjang dan confidence di luar 0–1", () => {
    expect(klasifikasiLlmSchema.safeParse({ ...valid, alasan: "   " }).success).toBe(false);
    expect(klasifikasiLlmSchema.safeParse({ ...valid, alasan: "x".repeat(401) }).success).toBe(
      false,
    );
    expect(klasifikasiLlmSchema.safeParse({ ...valid, confidence: -0.1 }).success).toBe(false);
    expect(klasifikasiLlmSchema.safeParse({ ...valid, confidence: 1.2 }).success).toBe(false);
    expect(klasifikasiLlmSchema.safeParse({ ...valid, confidence: "0.8" }).success).toBe(false);
    expect(klasifikasiLlmSchema.safeParse({ ...valid, confidence: 0 }).success).toBe(true);
    expect(klasifikasiLlmSchema.safeParse({ ...valid, confidence: 1 }).success).toBe(true);
  });
});

describe("ringkasan chat ber-consent", () => {
  function msg(i: number, isi = `pesan-${i}`): ChatRingkasMessage {
    return { role: i % 2 === 0 ? "user" : "assistant", isi };
  }

  it("mengambil maksimal 20 pesan terakhir, urut lama → baru", () => {
    const messages = Array.from({ length: 25 }, (_, i) => msg(i + 1));
    const ringkas = ringkasRiwayatChat(messages);
    expect(ringkas).toHaveLength(20);
    expect(ringkas[0].isi).toBe("pesan-6");
    expect(ringkas[19].isi).toBe("pesan-25");
  });

  it("membatasi total 4.000 karakter dengan mengutamakan pesan terbaru", () => {
    const messages: ChatRingkasMessage[] = [
      { role: "user", isi: "a".repeat(2500) },
      { role: "assistant", isi: "b".repeat(2500) },
    ];
    const ringkas = ringkasRiwayatChat(messages);
    expect(ringkas).toHaveLength(1);
    expect(ringkas[0].isi).toBe("b".repeat(2500));
    expect(ringkas.reduce((n, m) => n + m.isi.length, 0)).toBeLessThanOrEqual(4000);
  });

  it("memotong pesan terbaru yang melebihi 4.000 karakter", () => {
    const ringkas = ringkasRiwayatChat([{ role: "user", isi: `awal-${"z".repeat(5000)}` }]);
    expect(ringkas).toHaveLength(1);
    expect(ringkas[0].isi.length).toBe(4000);
    expect(ringkas[0].isi.endsWith("z")).toBe(true);
  });

  it("menghapus pesan kosong", () => {
    expect(
      ringkasRiwayatChat([
        { role: "user", isi: "  " },
        { role: "assistant", isi: "Halo" },
      ]),
    ).toEqual([{ role: "assistant", isi: "Halo" }]);
  });
});

describe("prompt & payload klasifikasi", () => {
  const ctx: ProspekContext = {
    chat_messages: [
      { role: "user", isi: "Apakah baterai VF 6 aman dan berapa garansinya?" },
      { role: "assistant", isi: "Maaf, belum ada informasi." },
    ],
    rekomendasi_terakhir: {
      budget: 450_000_000,
      jarak_harian_km: 40,
      penumpang: 5,
      daya_rumah_va: 2200,
      status: "ok",
      items: [{ rank: 1, nama: "VinFast VF 6 Eco", skor_total: 97 }],
    },
    bookings: [
      {
        status: "diajukan",
        tanggal: "2026-12-31",
        slot: "10:00:00",
        dealer: "Dealer Simulasi Jakarta Selatan (dummy)",
        model: "VinFast VF 6 Eco",
      },
    ],
    sales_requests: [],
  };

  it("prompt sistem memuat rubrik 5 kategori & larangan menentukan minat", () => {
    const prompt = buildKlasifikasiSystemPrompt();
    for (const k of KATEGORI_KERAGUAN) expect(prompt).toContain(k);
    expect(prompt).toContain("Jangan pernah menentukan");
    expect(prompt).toContain("tingkat minat dihitung aturan server");
    expect(prompt).toContain("kategori_utama");
    expect(prompt).toContain("kategori_lain");
    expect(prompt).toContain("confidence");
    expect(prompt).toContain("JSON");
  });

  it("payload hanya memuat ringkasan chat, rekomendasi, booking, permintaan sales", () => {
    const payload = buildKlasifikasiPayload(ctx);
    expect(payload.chat_ber_consent).toHaveLength(2);
    expect(payload.kebutuhan_rekomendasi_terakhir).toEqual({
      budget: 450_000_000,
      jarak_harian_km: 40,
      penumpang: 5,
      daya_rumah_va: 2200,
    });
    expect(payload.model_direkomendasikan).toEqual([
      { rank: 1, nama: "VinFast VF 6 Eco", skor_total: 97 },
    ]);
    expect(payload.booking).toHaveLength(1);
    expect(payload.permintaan_sales).toEqual([]);

    const messages: AiMessage[] = buildKlasifikasiMessages(ctx);
    expect(messages).toHaveLength(2);
    expect(messages[0].role).toBe("system");
    expect(messages[1].role).toBe("user");
    expect(messages[1].content).toContain('"budget": 450000000');
    expect(messages[1].content).toContain("Apakah baterai VF 6 aman");
    expect(messages[1].content).not.toContain("tingkat_minat");
  });

  it("sumber_data mengikuti sinyal yang tersedia", () => {
    expect(sumberDataDariKonteks(ctx)).toEqual(["chat", "rekomendasi", "booking"]);
    expect(
      sumberDataDariKonteks({
        chat_messages: [],
        rekomendasi_terakhir: null,
        bookings: [],
        sales_requests: [{ dealer: "D", waktu: "2026-12-29T00:00:00Z", status: "baru" }],
      }),
    ).toEqual(["permintaan_sales"]);
    expect(
      sumberDataDariKonteks({
        chat_messages: [],
        rekomendasi_terakhir: null,
        bookings: [],
        sales_requests: [],
      }),
    ).toEqual([]);
  });

  it("konfigurasi AI klasifikasi: temperature 0.05, max_tokens 300, timeout 10 dtk", () => {
    expect(AI_DEFAULTS.temperature.classification).toBe(0.05);
    expect(AI_DEFAULTS.maxTokens.classification).toBe(300);
    expect(AI_DEFAULTS.timeoutMs.classification).toBe(10_000);
  });
});

describe("pipeline klasifikasi prospek (LLM + retry + fallback)", () => {
  function makeContext(overrides: Partial<ProspekContext> = {}): ProspekContext {
    return {
      chat_messages: [{ role: "user", isi: "Apakah baterai aman?" }],
      rekomendasi_terakhir: null,
      bookings: [],
      sales_requests: [],
      ...overrides,
    };
  }

  function makeGenerator(steps: Array<KlasifikasiGenerationResult | Error>) {
    const calls: AiMessage[][] = [];
    const queue = [...steps];
    const generate: KlasifikasiGenerator = async (messages) => {
      calls.push(messages.map((m) => ({ ...m })));
      const next = queue.shift();
      if (!next) throw new Error("tidak ada respons palsu");
      if (next instanceof Error) throw next;
      return next;
    };
    return { generate, calls };
  }

  const valid: KlasifikasiGenerationResult = {
    data: {
      kategori_utama: "baterai",
      kategori_lain: ["charging_jarak"],
      alasan: "Menanyakan keamanan baterai dan jarak tempuh.",
      confidence: 0.8,
    },
    model: "deepseek-flash",
  };

  it("output valid → status terklasifikasi, model_version dari LLM, minat dari aturan", async () => {
    const { generate, calls } = makeGenerator([valid]);
    const result = await jalankanKlasifikasiProspek({
      context: makeContext(),
      generate,
    });
    expect(calls).toHaveLength(1);
    expect(result).toEqual({
      kategori_utama: "baterai",
      kategori_lain: ["charging_jarak"],
      alasan: "Menanyakan keamanan baterai dan jarak tempuh.",
      confidence: 0.8,
      tingkat_minat: "rendah", // chat/rekomendasi tidak memengaruhi minat
      status: "terklasifikasi",
      model_version: "deepseek-flash",
      sumber_data: ["chat"],
    });
  });

  it("tingkat_minat tetap dari aturan meski LLM mengembalikan kategori apa pun", async () => {
    const { generate } = makeGenerator([
      {
        data: {
          kategori_utama: "harga",
          kategori_lain: [],
          alasan: "Menanyakan budget.",
          confidence: 0.4,
        },
        model: "deepseek-flash",
      },
    ]);
    const result = await jalankanKlasifikasiProspek({
      context: makeContext({
        bookings: [
          { status: "batal", tanggal: "2026-12-30", slot: "08:00", dealer: "D", model: "M" },
        ],
        sales_requests: [{ dealer: "D", waktu: "2026-12-29T00:00:00Z", status: "baru" }],
      }),
      generate,
    });
    expect(result.kategori_utama).toBe("harga");
    expect(result.tingkat_minat).toBe("sedang");
    expect(result.sumber_data).toEqual(["chat", "booking", "permintaan_sales"]);
  });

  it("gagal sekali → retry 1× lalu berhasil", async () => {
    const { generate, calls } = makeGenerator([new Error("DeepSeek timeout"), valid]);
    const result = await jalankanKlasifikasiProspek({
      context: makeContext(),
      generate,
    });
    expect(calls).toHaveLength(2);
    expect(result.status).toBe("terklasifikasi");
    expect(result.kategori_utama).toBe("baterai");
  });

  it("output tidak valid → dianggap gagal, retry 1×", async () => {
    const invalid = {
      data: {
        kategori_utama: "baterai",
        kategori_lain: ["baterai"],
        alasan: "Duplikat kategori utama.",
        confidence: 0.5,
      },
      model: "deepseek-flash",
    } as unknown as KlasifikasiGenerationResult;
    const { generate, calls } = makeGenerator([invalid, valid]);
    const result = await jalankanKlasifikasiProspek({ context: makeContext(), generate });
    expect(calls).toHaveLength(2);
    expect(result.status).toBe("terklasifikasi");
  });

  it("gagal 2× → fallback kategori lainnya + minat tetap dari aturan + fallback-rule-v1", async () => {
    const { generate, calls } = makeGenerator([
      new Error("HTTP 500"),
      new Error("Respons DeepSeek bukan JSON yang valid"),
    ]);
    const result = await jalankanKlasifikasiProspek({
      context: makeContext({
        bookings: [
          { status: "diajukan", tanggal: "2026-12-31", slot: "10:00", dealer: "D", model: "M" },
        ],
      }),
      generate,
    });
    expect(calls).toHaveLength(2);
    expect(result).toEqual({
      kategori_utama: "lainnya",
      kategori_lain: [],
      alasan: FALLBACK_ALASAN,
      confidence: null,
      tingkat_minat: "tinggi",
      status: "gagal",
      model_version: FALLBACK_MODEL_VERSION,
      sumber_data: ["chat", "booking"],
    });
    expect(result.alasan).toBe("Klasifikasi otomatis tidak tersedia.");
    expect(result.model_version).toBe("fallback-rule-v1");
  });

  it("fallbackKlasifikasi memakai aturan minat yang diberikan", () => {
    const result = fallbackKlasifikasi("sedang", ["permintaan_sales"]);
    expect(result).toMatchObject({
      kategori_utama: "lainnya",
      kategori_lain: [],
      confidence: null,
      tingkat_minat: "sedang",
      status: "gagal",
      model_version: "fallback-rule-v1",
      sumber_data: ["permintaan_sales"],
    });
  });
});
