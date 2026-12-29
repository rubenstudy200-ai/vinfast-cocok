import { describe, expect, it } from "vitest";
import type { AiMessage } from "@/lib/ai/provider";
import { AI_DEFAULTS } from "@/lib/ai/provider";
import {
  buildExplanationMessages,
  buildExplanationSystemPrompt,
  buildTemplateReasons,
  explainRecommendations,
  mergeReasons,
  recommendationExplanationSchema,
  type ExplanationGenerationResult,
  type ExplanationGenerator,
} from "@/lib/ai/recommendation-explanation";
import {
  FLAG_DATA_BELUM_TERSEDIA,
  FLAG_KAPASITAS_TIDAK_CUKUP,
  FLAG_KURSI_KURANG_1,
  FLAG_PERLU_CHARGING,
} from "@/lib/scoring/constants";
import {
  buildFallbackReason,
  buildNoModelMessage,
  evaluateModel,
  hitungSkorDaya,
  hitungSkorJarak,
  hitungSkorPenumpang,
  recommendModels,
  type CarModelForScoring,
  type RecommendationInput,
} from "@/lib/scoring/recommend";
import { recommendationInputSchema } from "@/lib/scoring/schema";

function model(overrides: Partial<CarModelForScoring> & { id: string }): CarModelForScoring {
  return {
    slug: overrides.id,
    nama: `Model ${overrides.id}`,
    varian: null,
    harga_otr: 300_000_000,
    kursi: 5,
    jarak_tempuh_km: 400,
    standar_jarak: "NEDC",
    baterai_kwh: 50,
    daya_ac_kw: 7.4,
    aktif: true,
    ...overrides,
  };
}

const INPUT: RecommendationInput = {
  budget: 500_000_000,
  jarak_harian_km: 40,
  penumpang: 5,
  daya_rumah_va: 2200,
};

describe("eligibility & tidak_ada_model", () => {
  it("hanya model aktif dengan harga ≤ budget yang dihitung", () => {
    const models = [
      model({ id: "murah-nonaktif", harga_otr: 100_000_000, aktif: false }),
      model({ id: "mahal", harga_otr: 600_000_000 }),
      model({ id: "pas", harga_otr: 230_130_000, kursi: 4, jarak_tempuh_km: 215 }),
    ];
    const result = recommendModels(models, { ...INPUT, budget: 230_130_000 });
    expect(result.status).toBe("ok");
    expect(result.items.map((i) => i.model.id)).toEqual(["pas"]);
    expect(result.items[0].skor_budget).toBe(100);
  });

  it("budget di bawah semua model aktif → tidak_ada_model + harga termurah aktif", () => {
    const models = [
      model({ id: "nonaktif", harga_otr: 90_000_000, aktif: false }),
      model({ id: "termurah", harga_otr: 230_130_000 }),
      model({ id: "lain", harga_otr: 400_000_000 }),
    ];
    const result = recommendModels(models, { ...INPUT, budget: 200_000_000 });
    expect(result.status).toBe("tidak_ada_model");
    expect(result.items).toEqual([]);
    expect(result.harga_termurah).toBe(230_130_000);
    expect(result.pesan).toContain("Tidak ada model VinFast yang sesuai dengan budget Anda.");
    expect(result.pesan).toContain("Rp 230.130.000");
    expect(result.pesan).toMatch(/naikkan budget|sales/i);
  });

  it("tanpa model aktif sama sekali tetap mengembalikan tidak_ada_model", () => {
    const result = recommendModels([], INPUT);
    expect(result.status).toBe("tidak_ada_model");
    expect(result.harga_termurah).toBeNull();
    expect(buildNoModelMessage(null)).toContain("Tidak ada model VinFast yang sesuai");
  });

  it("skor budget selalu 100 untuk kandidat (harga pas budget maupun jauh di bawah)", () => {
    const a = model({ id: "a", harga_otr: 500_000_000 });
    const b = model({ id: "b", harga_otr: 200_000_000 });
    const items = recommendModels([a, b], INPUT).items;
    expect(items.every((i) => i.skor_budget === 100)).toBe(true);
  });
});

describe("faktor jarak harian", () => {
  it("mengikuti ambang rasio 3 / 2 / 1,5 / 1", () => {
    const cases: Array<[number, number, boolean]> = [
      [120, 100, false], // r = 3
      [119.6, 80, false], // r = 2.99
      [80, 80, false], // r = 2
      [79.6, 60, false], // r = 1.99
      [60, 60, false], // r = 1.5
      [59.6, 30, false], // r = 1.49
      [40, 30, false], // r = 1
      [39.6, 0, true], // r = 0.99
    ];
    for (const [range, skor, flag] of cases) {
      const flags: string[] = [];
      const result = hitungSkorJarak(range, 40, flags);
      expect(result.skor, `range ${range}`).toBe(skor);
      expect(flags.includes(FLAG_PERLU_CHARGING)).toBe(flag);
    }
  });

  it("memakai max(jarak_harian, 10) sebagai pembagi", () => {
    const flags: string[] = [];
    // 30 / max(5, 10) = 3 → 100
    expect(hitungSkorJarak(30, 5, flags).skor).toBe(100);
    expect(flags).toEqual([]);
    // 29.6 / 10 = 2.96 → 80
    expect(hitungSkorJarak(29.6, 5, flags).skor).toBe(80);
  });

  it("range null → skor netral 50 + flag data belum tersedia", () => {
    const flags: string[] = [];
    const result = hitungSkorJarak(null, 40, flags);
    expect(result.skor).toBe(50);
    expect(result.rasio).toBeNull();
    expect(flags).toEqual([FLAG_DATA_BELUM_TERSEDIA]);
  });
});

describe("faktor penumpang", () => {
  it("kursi ≥ penumpang → 100; kurang 1 → 25; selisih ≥ 2 → 0", () => {
    let flags: string[] = [];
    expect(hitungSkorPenumpang(5, 5, flags)).toBe(100);
    expect(hitungSkorPenumpang(6, 5, flags)).toBe(100);
    expect(flags).toEqual([]);

    flags = [];
    expect(hitungSkorPenumpang(4, 5, flags)).toBe(25);
    expect(flags).toEqual([FLAG_KURSI_KURANG_1]);

    flags = [];
    expect(hitungSkorPenumpang(3, 5, flags)).toBe(0);
    expect(flags).toEqual([FLAG_KAPASITAS_TIDAK_CUKUP]);

    flags = [];
    expect(hitungSkorPenumpang(5, 7, flags)).toBe(0);
    expect(flags).toEqual([FLAG_KAPASITAS_TIDAK_CUKUP]);
  });

  it("kursi null → skor netral 50 + flag data belum tersedia", () => {
    const flags: string[] = [];
    expect(hitungSkorPenumpang(null, 5, flags)).toBe(50);
    expect(flags).toEqual([FLAG_DATA_BELUM_TERSEDIA]);
  });
});

describe("faktor daya listrik rumah", () => {
  const base = {
    dayaRumahVa: 1000, // usable 0.8 kW
    dayaAcKw: 7.4,
    range: 200,
    bateraiKwh: 40, // efisiensi 5 km/kWh → 4 km/jam pada 0.8 kW
    flags: [] as string[],
  };

  it("mengikuti ambang jam isi ≤2 / ≤4 / ≤8 / ≤12 / >12", () => {
    const cases: Array<[number, number]> = [
      [8, 100], // 2 jam
      [16, 80], // 4 jam
      [32, 60], // 8 jam
      [48, 30], // 12 jam
      [52, 10], // 13 jam
    ];
    for (const [jarak, skor] of cases) {
      const flags: string[] = [];
      const res = hitungSkorDaya({ ...base, jarakHarianKm: jarak, flags });
      expect(res.skor, `jarak ${jarak}`).toBe(skor);
      expect(res.jam_isi).toBeCloseTo(jarak / 4, 6);
      expect(flags).toEqual([]);
    }
  });

  it("daya efektif = min(usable_kw, daya_ac_kw)", () => {
    // VA 11000 → usable 8.8 kW, tetapi AC 3.3 kW → efektif 3.3 kW
    const res = hitungSkorDaya({
      ...base,
      dayaRumahVa: 11000,
      dayaAcKw: 3.3,
      jarakHarianKm: 33, // 33 / (3.3 × 5) = 2 jam
      flags: [],
    });
    expect(res.usable_kw).toBeCloseTo(8.8, 6);
    expect(res.daya_efektif_kw).toBeCloseTo(3.3, 6);
    expect(res.efisiensi_km_per_kwh).toBeCloseTo(5, 6);
    expect(res.jam_isi).toBeCloseTo(2, 6);
    expect(res.skor).toBe(100);
  });

  it("daya AC null atau data baterai/range null → skor netral 50 + flag", () => {
    const flags: string[] = [];
    const res = hitungSkorDaya({
      ...base,
      dayaAcKw: null,
      jarakHarianKm: 40,
      flags,
    });
    expect(res.skor).toBe(50);
    expect(res.daya_efektif_kw).toBeNull();
    expect(res.jam_isi).toBeNull();
    expect(flags).toEqual([FLAG_DATA_BELUM_TERSEDIA]);

    const flags2: string[] = [];
    const res2 = hitungSkorDaya({
      ...base,
      bateraiKwh: null,
      jarakHarianKm: 40,
      flags: flags2,
    });
    expect(res2.skor).toBe(50);
    expect(flags2).toEqual([FLAG_DATA_BELUM_TERSEDIA]);
  });
});

describe("skor total berbobot & data hilang", () => {
  it("0,35·budget + 0,25·jarak + 0,25·penumpang + 0,15·daya, dibulatkan 2 desimal", () => {
    // budget 100; jarak 470/40=11.75→100; penumpang 5/5→100;
    // daya: usable 1.76 kW, efektif 1.76, efisiensi 470/59.6, jam 2.88 → 80
    const item = evaluateModel(
      model({
        id: "vf-6-eco",
        harga_otr: 404_200_000,
        jarak_tempuh_km: 470,
        kursi: 5,
        baterai_kwh: 59.6,
        daya_ac_kw: 11,
      }),
      INPUT,
    );
    expect(item.skor_budget).toBe(100);
    expect(item.skor_jarak).toBe(100);
    expect(item.skor_penumpang).toBe(100);
    expect(item.skor_daya).toBe(80);
    expect(item.skor_total).toBe(97);
    expect(item.flags).toEqual([]);
  });

  it("kombinasi faktor menghasilkan total pecahan 2 desimal", () => {
    // budget 100 (35); jarak 200/100=2→80 (20); penumpang 6 vs 7→25 (6.25);
    // daya: VA 900→usable 0.72, efektif 0.72, efisiensi 5, jam 27.78→10 (1.5)
    const item = evaluateModel(
      model({
        id: "x",
        harga_otr: 300_000_000,
        jarak_tempuh_km: 200,
        kursi: 6,
        baterai_kwh: 40,
        daya_ac_kw: 3.3,
      }),
      { budget: 400_000_000, jarak_harian_km: 100, penumpang: 7, daya_rumah_va: 900 },
    );
    expect(item.skor_budget).toBe(100);
    expect(item.skor_jarak).toBe(80);
    expect(item.skor_penumpang).toBe(25);
    expect(item.skor_daya).toBe(10);
    expect(item.skor_total).toBe(62.75);
    expect(item.flags).toEqual([FLAG_KURSI_KURANG_1]);
  });

  it("semua field spesifikasi null → faktor netral 50, model tetap tampil, flag tidak duplikat", () => {
    const item = evaluateModel(
      model({
        id: "kosong",
        harga_otr: 250_000_000,
        jarak_tempuh_km: null,
        kursi: null,
        baterai_kwh: null,
        daya_ac_kw: null,
      }),
      { budget: 300_000_000, jarak_harian_km: 40, penumpang: 5, daya_rumah_va: 2200 },
    );
    expect(item.skor_budget).toBe(100);
    expect(item.skor_jarak).toBe(50);
    expect(item.skor_penumpang).toBe(50);
    expect(item.skor_daya).toBe(50);
    expect(item.skor_total).toBe(67.5);
    expect(item.flags).toEqual([FLAG_DATA_BELUM_TERSEDIA]);
  });
});

describe("urutan tie-breaker & batas 3 model", () => {
  it("skor total desc → harga termurah → id asc, ambil maksimal 3", () => {
    const models = [
      model({ id: "b", harga_otr: 300_000_000 }), // skor 100
      model({ id: "z", harga_otr: 250_000_000 }), // skor 100, lebih murah
      model({ id: "a", harga_otr: 250_000_000 }), // skor 100, harga sama, id lebih kecil
      model({
        id: "c",
        harga_otr: 200_000_000,
        jarak_tempuh_km: 50, // skor jarak rendah
        kursi: 4,
        daya_ac_kw: null,
      }),
    ];
    const result = recommendModels(models, {
      budget: 500_000_000,
      jarak_harian_km: 40,
      penumpang: 5,
      daya_rumah_va: 6600,
    });
    expect(result.items.map((i) => i.model.id)).toEqual(["a", "z", "b"]);
    expect(result.items).toHaveLength(3);
    expect(result.items.every((i) => i.skor_total === 100)).toBe(true);
    expect(result.items.some((i) => i.model.id === "c")).toBe(false);
  });

  it("skor lebih tinggi selalu di atas harga lebih murah", () => {
    const models = [
      model({ id: "murah-kurang", harga_otr: 250_000_000, kursi: 4 }), // 93.75
      model({ id: "mahal-pas", harga_otr: 450_000_000, kursi: 5 }), // 100
    ];
    const result = recommendModels(models, {
      budget: 500_000_000,
      jarak_harian_km: 40,
      penumpang: 5,
      daya_rumah_va: 6600,
    });
    expect(result.items.map((i) => i.model.id)).toEqual(["mahal-pas", "murah-kurang"]);
    expect(result.items[0].skor_total).toBe(100);
    expect(result.items[1].skor_total).toBe(81.25);
  });
});

describe("alasan template (fallback)", () => {
  it("menyebut harga vs budget, jarak, kursi, dan estimasi pengisian dari data faktor", () => {
    const item = evaluateModel(
      model({
        id: "vf-6-eco",
        nama: "VinFast VF 6",
        varian: "Eco",
        harga_otr: 404_200_000,
        jarak_tempuh_km: 470,
        kursi: 5,
        baterai_kwh: 59.6,
        daya_ac_kw: 11,
      }),
      { budget: 480_000_000, jarak_harian_km: 40, penumpang: 5, daya_rumah_va: 2200 },
    );
    const reason = buildFallbackReason(item, {
      budget: 480_000_000,
      jarak_harian_km: 40,
      penumpang: 5,
      daya_rumah_va: 2200,
    });
    expect(reason).toContain("Harga Rp 404.200.000 masuk budget (84% dari budget Rp 480.000.000)");
    expect(reason).toContain("jarak tempuh 470 km (NEDC) cukup untuk 40 km/hari");
    expect(reason).toContain("5 kursi sesuai 5 penumpang");
    expect(reason).toContain("pengisian di rumah ±2,9 jam (daya efektif 1,76 kW)");
    expect(reason.endsWith(".")).toBe(true);
  });

  it("menyebut kekurangan bila ada flag", () => {
    const input = {
      budget: 300_000_000,
      jarak_harian_km: 100,
      penumpang: 5,
      daya_rumah_va: 2200,
    };
    const item = evaluateModel(
      model({
        id: "kurang",
        harga_otr: 250_000_000,
        jarak_tempuh_km: 80, // r = 0.8 → flag charging
        kursi: 4, // kurang 1
        daya_ac_kw: null,
      }),
      input,
    );
    const reason = buildFallbackReason(item, input);
    expect(reason).toContain("perlu pengisian lebih dari sekali sehari");
    expect(reason).toContain("4 kursi kurang 1 dari 5 penumpang");
    expect(reason).toContain("data daya AC belum tersedia");
  });

  it("menyebut data belum tersedia untuk range & kursi null", () => {
    const input = {
      budget: 300_000_000,
      jarak_harian_km: 40,
      penumpang: 5,
      daya_rumah_va: 2200,
    };
    const item = evaluateModel(
      model({ id: "kosong", jarak_tempuh_km: null, kursi: null, daya_ac_kw: null }),
      input,
    );
    const reason = buildFallbackReason(item, input);
    expect(reason).toContain("data jarak tempuh belum tersedia");
    expect(reason).toContain("data jumlah kursi belum tersedia");
  });
});

describe("validasi input rekomendasi", () => {
  it("menerima input valid", () => {
    const res = recommendationInputSchema.safeParse({
      budget: 450_000_000,
      jarak_harian_km: 40,
      penumpang: 5,
      daya_rumah_va: 2200,
    });
    expect(res.success).toBe(true);
  });

  it("menolak budget/penumpang/daya di luar ketentuan", () => {
    const base = {
      budget: 450_000_000,
      jarak_harian_km: 40,
      penumpang: 5,
      daya_rumah_va: 2200,
    };
    expect(recommendationInputSchema.safeParse({ ...base, budget: 0 }).success).toBe(false);
    expect(recommendationInputSchema.safeParse({ ...base, budget: 1.5 }).success).toBe(false);
    expect(recommendationInputSchema.safeParse({ ...base, budget: "450000000" }).success).toBe(false);
    expect(recommendationInputSchema.safeParse({ ...base, jarak_harian_km: 0 }).success).toBe(false);
    expect(recommendationInputSchema.safeParse({ ...base, penumpang: 0 }).success).toBe(false);
    expect(recommendationInputSchema.safeParse({ ...base, penumpang: 8 }).success).toBe(false);
    expect(recommendationInputSchema.safeParse({ ...base, daya_rumah_va: 1000 }).success).toBe(false);
    expect(recommendationInputSchema.safeParse({ ...base, daya_rumah_va: 16500 }).success).toBe(true);
  });
});

describe("penjelasan rekomendasi LLM + fallback", () => {
  const input: RecommendationInput = {
    budget: 500_000_000,
    jarak_harian_km: 40,
    penumpang: 5,
    daya_rumah_va: 2200,
  };
  const items = recommendModels(
    [
      model({ id: "m1", nama: "VinFast VF 6", varian: "Eco", harga_otr: 404_200_000 }),
      // kursi 4 → skor penumpang lebih rendah sehingga m1 menempati peringkat 1
      model({ id: "m2", nama: "VinFast VF 5", harga_otr: 323_170_000, kursi: 4 }),
    ],
    input,
  ).items;

  function makeGenerator(steps: Array<ExplanationGenerationResult | Error>) {
    const calls: AiMessage[][] = [];
    const queue = [...steps];
    const generate: ExplanationGenerator = async (messages) => {
      calls.push(messages.map((m) => ({ ...m })));
      const next = queue.shift();
      if (!next) throw new Error("tidak ada respons palsu");
      if (next instanceof Error) throw next;
      return next;
    };
    return { generate, calls };
  }

  it("konfigurasi AI penjelasan: temperature 0.2, max_tokens 800, timeout 8 dtk", () => {
    expect(AI_DEFAULTS.temperature.explanation).toBe(0.2);
    expect(AI_DEFAULTS.maxTokens.explanation).toBe(800);
    expect(AI_DEFAULTS.timeoutMs.explanation).toBe(8_000);
  });

  it("prompt hanya memuat data profil + model + skor + flag", () => {
    const [system, user] = buildExplanationMessages(input, items);
    expect(system.role).toBe("system");
    expect(system.content).toContain("HANYA gunakan angka dan fakta");
    expect(system.content).toContain("maksimal 3 kalimat");
    expect(system.content).toContain("flags");
    expect(user.content).toContain('"model_id": "m1"');
    expect(user.content).toContain('"model_id": "m2"');
    expect(user.content).toContain('"budget": 500000000');
    expect(user.content).toContain('"total"');
    expect(buildExplanationSystemPrompt()).toContain("JSON");
  });

  it("output LLM lengkap → sumber_alasan llm + model_version", async () => {
    const { generate, calls } = makeGenerator([
      {
        data: {
          alasan: [
            { model_id: "m1", alasan: "VF 6 Eco cocok karena harganya masuk budget. " },
            { model_id: "m2", alasan: "VF 5 lebih murah dan tetap sesuai 5 penumpang." },
          ],
        },
        model: "deepseek-flash",
        tokenUsage: { totalTokens: 200 },
      },
    ]);
    const explanation = await explainRecommendations({ input, items, generate });
    expect(calls).toHaveLength(1);
    expect(explanation.sumber).toBe("llm");
    expect(explanation.modelVersion).toBe("deepseek-flash");
    expect(explanation.alasan.m1).toBe("VF 6 Eco cocok karena harganya masuk budget.");
    expect(explanation.alasan.m2).toContain("VF 5 lebih murah");

    const merged = mergeReasons(items, explanation);
    expect(merged.map((i) => i.rank)).toEqual([1, 2]);
    expect(merged.every((i) => i.sumber_alasan === "llm")).toBe(true);
    expect(merged[0].alasan).toBe(explanation.alasan.m1);
  });

  it("LLM error/timeout → semua alasan template, model_version null", async () => {
    const { generate } = makeGenerator([new Error("DeepSeek timeout setelah 8000 ms")]);
    const explanation = await explainRecommendations({ input, items, generate });
    expect(explanation.sumber).toBe("template");
    expect(explanation.modelVersion).toBeNull();
    expect(explanation.alasan).toEqual(buildTemplateReasons(input, items));
    expect(explanation.alasan.m1).toBe(buildFallbackReason(items[0], input));
  });

  it("output LLM tidak lengkap (ada model tanpa alasan) → fallback template", async () => {
    const { generate } = makeGenerator([
      {
        data: { alasan: [{ model_id: "m1", alasan: "Hanya menjelaskan satu model." }] },
        model: "deepseek-flash",
        tokenUsage: null,
      },
    ]);
    const explanation = await explainRecommendations({ input, items, generate });
    expect(explanation.sumber).toBe("template");
    expect(explanation.modelVersion).toBeNull();
    expect(explanation.alasan.m1).toBe(buildFallbackReason(items[0], input));
    expect(explanation.alasan.m2).toBe(buildFallbackReason(items[1], input));
  });

  it("tanpa model → tidak memanggil LLM", async () => {
    const { generate, calls } = makeGenerator([]);
    const explanation = await explainRecommendations({ input, items: [], generate });
    expect(calls).toHaveLength(0);
    expect(explanation).toEqual({
      alasan: {},
      sumber: "template",
      modelVersion: null,
      tokenUsage: null,
    });
  });

  it("skema output LLM menolak daftar kosong / alasan kosong", () => {
    expect(recommendationExplanationSchema.safeParse({ alasan: [] }).success).toBe(false);
    expect(
      recommendationExplanationSchema.safeParse({
        alasan: [{ model_id: "m1", alasan: "   " }],
      }).success,
    ).toBe(false);
    expect(
      recommendationExplanationSchema.safeParse({
        alasan: [{ model_id: "m1", alasan: "Cocok." }],
      }).success,
    ).toBe(true);
  });
});
