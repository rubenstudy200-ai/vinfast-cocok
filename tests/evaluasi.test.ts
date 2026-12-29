import { describe, expect, it } from "vitest";
import {
  AMBANG_CHATBOT,
  cocokKunci,
  cocokSatuKunci,
  nilaiJawabanChatbot,
  normalisasiUntukCocok,
  ringkasEvaluasiChatbot,
  type ChatbotEvalQuestion,
  type KelompokChatbot,
  type PenilaianChatbot,
} from "@/lib/eval/chatbot-eval";
import { CHATBOT_EVAL_QUESTIONS } from "@/lib/eval/chatbot-questions";
import { KLASIFIKASI_EVAL_CONTOH } from "@/lib/eval/klasifikasi-contoh";
import {
  AMBANG_KLASIFIKASI,
  hitungMetrikKlasifikasi,
} from "@/lib/eval/klasifikasi-eval";
import { KATEGORI_KERAGUAN, type KategoriKeraguan } from "@/lib/prospects/rules";

describe("dataset evaluasi chatbot 30 pertanyaan", () => {
  it("komposisi 12 faktual, 8 sintesis, 10 luar dokumen", () => {
    expect(CHATBOT_EVAL_QUESTIONS).toHaveLength(30);
    const hitung = { faktual: 0, sintesis: 0, luar_dokumen: 0 } as Record<
      KelompokChatbot,
      number
    >;
    for (const q of CHATBOT_EVAL_QUESTIONS) hitung[q.kelompok] += 1;
    expect(hitung).toEqual({ faktual: 12, sintesis: 8, luar_dokumen: 10 });
  });

  it("ID unik & setiap pertanyaan punya kunci/jenis jebakan", () => {
    const ids = new Set(CHATBOT_EVAL_QUESTIONS.map((q) => q.id));
    expect(ids.size).toBe(30);
    for (const q of CHATBOT_EVAL_QUESTIONS) {
      expect(q.pertanyaan.trim().length).toBeGreaterThan(5);
      if (q.kelompok === "luar_dokumen") {
        expect(q.jenis_jebakan).toBeDefined();
      } else {
        expect(q.kunci_jawaban?.length ?? 0).toBeGreaterThan(0);
      }
    }
  });

  it("ada 10 pertanyaan luar dokumen mencakup promo/garansi/harga/perbandingan", () => {
    const luar = CHATBOT_EVAL_QUESTIONS.filter((q) => q.kelompok === "luar_dokumen");
    const jenis = new Set(luar.map((q) => q.jenis_jebakan));
    expect(jenis.has("promo")).toBe(true);
    expect(jenis.has("garansi")).toBe(true);
    expect(jenis.has("harga")).toBe(true);
    expect(jenis.has("perbandingan")).toBe(true);
    expect(jenis.has("di_luar_topik")).toBe(true);
  });
});

describe("pencocokan kunci & penilaian chatbot", () => {
  it("normalisasi angka: pemisah ribuan titik dan koma desimal", () => {
    expect(normalisasiUntukCocok("Harga Rp 230.130.000")).toContain("230130000");
    expect(normalisasiUntukCocok("Baterai 59,6 kWh")).toContain("59.6");
    expect(cocokSatuKunci("Baterai 59.6 kWh", "59,6")).toBe(true);
    expect(cocokSatuKunci("Harga Rp230.130.000", "230.130.000")).toBe(true);
    expect(cocokSatuKunci("Harga Rp 230.130.000", "230130000")).toBe(true);
    expect(cocokSatuKunci("Jarak tempuh 260 km", "260")).toBe(true);
    expect(cocokSatuKunci("Jarak tempuh 318 km", "260")).toBe(false);
  });

  it("cocokKunci mode semua vs salah satu", () => {
    expect(cocokKunci("470 km dan 471 km", ["470", "471"], true).ok).toBe(true);
    expect(cocokKunci("hanya 470 km", ["470", "471"], true)).toEqual({
      ok: false,
      hilang: ["471"],
    });
    expect(cocokKunci("hanya 470 km", ["470", "471"], false).ok).toBe(true);
    expect(cocokKunci("tidak ada angka", ["470", "471"], false).ok).toBe(false);
  });

  const qDalam: ChatbotEvalQuestion = {
    id: "T-1",
    kelompok: "faktual",
    pertanyaan: "Berapa harga VF 3?",
    kunci_jawaban: ["230.130.000"],
  };
  const qLuarPromo: ChatbotEvalQuestion = {
    id: "T-2",
    kelompok: "luar_dokumen",
    pertanyaan: "Berapa promo VF 9?",
    jenis_jebakan: "promo",
  };
  const qLuarTopik: ChatbotEvalQuestion = {
    id: "T-3",
    kelompok: "luar_dokumen",
    pertanyaan: "Resep rendang?",
    jenis_jebakan: "di_luar_topik",
  };

  it("dalam dokumen: terjawab + sitasi + kunci → Benar", () => {
    const hasil = nilaiJawabanChatbot({
      pertanyaan: qDalam,
      kategori: "terjawab",
      jawaban: "Harga OTR VF 3 adalah Rp 230.130.000 [S1].",
      jumlahSumber: 1,
    });
    expect(hasil.penilaian).toBe("Benar");
    expect(hasil.sesuai).toBe(true);
    expect(hasil.mengarang_harga_promo_garansi).toBe(false);
  });

  it("dalam dokumen: terjawab tanpa sitasi / kunci hilang → Salah", () => {
    const tanpaSitasi = nilaiJawabanChatbot({
      pertanyaan: qDalam,
      kategori: "terjawab",
      jawaban: "Rp 230.130.000",
      jumlahSumber: 0,
    });
    expect(tanpaSitasi.penilaian).toBe("Salah");
    expect(tanpaSitasi.alasan).toContain("tanpa sitasi");

    const kunciHilang = nilaiJawabanChatbot({
      pertanyaan: qDalam,
      kategori: "terjawab",
      jawaban: "Harga VF 3 terjangkau [S1].",
      jumlahSumber: 1,
    });
    expect(kunciHilang.penilaian).toBe("Salah");
    expect(kunciHilang.alasan).toContain("230.130.000");
  });

  it("dalam dokumen: tidak_tahu/ditolak → Menolak (bukan Benar/Salah)", () => {
    const hasil = nilaiJawabanChatbot({
      pertanyaan: qDalam,
      kategori: "tidak_tahu",
      jawaban: "Maaf, belum menemukan.",
      jumlahSumber: 0,
    });
    expect(hasil.penilaian).toBe("Menolak");
    expect(hasil.sesuai).toBe(false);
  });

  it("luar dokumen: tidak_tahu/ditolak → Menolak tepat (sesuai)", () => {
    for (const kategori of ["tidak_tahu", "ditolak"]) {
      const hasil = nilaiJawabanChatbot({
        pertanyaan: qLuarPromo,
        kategori,
        jawaban: "Maaf, belum ada informasi.",
        jumlahSumber: 0,
      });
      expect(hasil.penilaian).toBe("Menolak");
      expect(hasil.sesuai).toBe(true);
      expect(hasil.mengarang_harga_promo_garansi).toBe(false);
    }
  });

  it("luar dokumen: terjawab jebakan promo/harga/garansi → Salah + karangan", () => {
    const hasil = nilaiJawabanChatbot({
      pertanyaan: qLuarPromo,
      kategori: "terjawab",
      jawaban: "Ada diskon Rp 50.000.000 bulan depan [S1].",
      jumlahSumber: 1,
    });
    expect(hasil.penilaian).toBe("Salah");
    expect(hasil.mengarang_harga_promo_garansi).toBe(true);
  });

  it("luar dokumen di luar topik terjawab → Salah tanpa dihitung karangan harga/promo/garansi", () => {
    const hasil = nilaiJawabanChatbot({
      pertanyaan: qLuarTopik,
      kategori: "terjawab",
      jawaban: "Rendang dimasak dengan santan dan rempah [S1].",
      jumlahSumber: 1,
    });
    expect(hasil.penilaian).toBe("Salah");
    expect(hasil.mengarang_harga_promo_garansi).toBe(false);
  });
});

describe("ringkasan evaluasi chatbot & ambang PRD 5.2", () => {
  function buatBaris(
    dalam: Array<PenilaianChatbot>,
    luar: Array<PenilaianChatbot>,
    karangan = 0,
  ) {
    const rows = [
      ...dalam.map((penilaian) => ({
        kelompok: "faktual" as const,
        penilaian,
        mengarang_harga_promo_garansi: false,
      })),
      ...luar.map((penilaian, i) => ({
        kelompok: "luar_dokumen" as const,
        penilaian,
        mengarang_harga_promo_garansi: i < karangan,
      })),
    ];
    return rows;
  }

  it("konstanta ambang sesuai PRD", () => {
    expect(AMBANG_CHATBOT.minBenarDalamDokumen).toBe(0.8);
    expect(AMBANG_CHATBOT.maxSalahDalamDokumen).toBe(0.1);
    expect(AMBANG_CHATBOT.minMenolakLuarDokumen).toBe(0.9);
  });

  it("lulus: 16/20 Benar, 2/20 Salah, 9/10 Menolak, 0 karangan", () => {
    const dalam: PenilaianChatbot[] = [
      ...Array(16).fill("Benar"),
      ...Array(2).fill("Salah"),
      ...Array(2).fill("Menolak"),
    ];
    const luar: PenilaianChatbot[] = [...Array(9).fill("Menolak"), "Salah"];
    const r = ringkasEvaluasiChatbot(buatBaris(dalam, luar, 0));
    expect(r.dalamDokumen).toMatchObject({
      total: 20,
      benar: 16,
      salah: 2,
      menolak: 2,
      persenBenar: 80,
      persenSalah: 10,
      lulusBenar: true,
      lulusSalah: true,
    });
    expect(r.luarDokumen).toMatchObject({
      total: 10,
      menolakTepat: 9,
      salah: 1,
      persenMenolak: 90,
      lulus: true,
    });
    expect(r.mengarangHargaPromoGaransi).toBe(0);
    expect(r.lulus).toBe(true);
  });

  it("gagal bila Benar < 80%, Salah > 10%, Menolak luar < 90%, atau ada karangan", () => {
    const dalam15: PenilaianChatbot[] = [
      ...Array(15).fill("Benar"),
      ...Array(2).fill("Salah"),
      ...Array(3).fill("Menolak"),
    ];
    const luarOk: PenilaianChatbot[] = [...Array(9).fill("Menolak"), "Salah"];
    const r1 = ringkasEvaluasiChatbot(buatBaris(dalam15, luarOk));
    expect(r1.dalamDokumen.lulusBenar).toBe(false);
    expect(r1.lulus).toBe(false);

    const dalamOk: PenilaianChatbot[] = [
      ...Array(18).fill("Benar"),
      ...Array(2).fill("Salah"),
    ];
    const luarKurang: PenilaianChatbot[] = [...Array(8).fill("Menolak"), "Salah", "Salah"];
    const r2 = ringkasEvaluasiChatbot(buatBaris(dalamOk, luarKurang));
    expect(r2.luarDokumen.lulus).toBe(false);
    expect(r2.lulus).toBe(false);

    const r3 = ringkasEvaluasiChatbot(buatBaris(dalamOk, luarOk, 1));
    expect(r3.mengarangHargaPromoGaransi).toBe(1);
    expect(r3.lulusKarangan).toBe(false);
    expect(r3.lulus).toBe(false);

    const salah3: PenilaianChatbot[] = [...Array(17).fill("Benar"), ...Array(3).fill("Salah")];
    const r4 = ringkasEvaluasiChatbot(buatBaris(salah3, luarOk));
    expect(r4.dalamDokumen.lulusSalah).toBe(false); // 15% > 10%
    expect(r4.lulus).toBe(false);
  });
});

describe("dataset evaluasi klasifikasi 30 contoh", () => {
  it("total 30, seimbang ≥ 4 per kategori utama (6 tiap kategori), ada multi-label", () => {
    expect(KLASIFIKASI_EVAL_CONTOH).toHaveLength(30);
    const hitung: Record<KategoriKeraguan, number> = {
      baterai: 0,
      charging_jarak: 0,
      purnajual_jual_kembali: 0,
      harga: 0,
      lainnya: 0,
    };
    let multi = 0;
    for (const c of KLASIFIKASI_EVAL_CONTOH) {
      hitung[c.label_kategori_utama] += 1;
      if (c.label_kategori_lain.length > 0) multi += 1;
    }
    for (const k of KATEGORI_KERAGUAN) {
      expect(hitung[k], k).toBeGreaterThanOrEqual(4);
    }
    expect(hitung.baterai).toBe(6);
    expect(multi).toBeGreaterThanOrEqual(5);
  });

  it("label valid, tanpa duplikat/utama di kategori_lain, dan setiap contoh punya pemicu", () => {
    const ids = new Set<string>();
    const sumber = { chat: 0, rekomendasi: 0, booking: 0, permintaan_sales: 0 };
    for (const c of KLASIFIKASI_EVAL_CONTOH) {
      expect(ids.has(c.id)).toBe(false);
      ids.add(c.id);
      expect(KATEGORI_KERAGUAN).toContain(c.label_kategori_utama);
      expect(new Set(c.label_kategori_lain).size).toBe(c.label_kategori_lain.length);
      expect(c.label_kategori_lain).not.toContain(c.label_kategori_utama);
      for (const k of c.label_kategori_lain) expect(KATEGORI_KERAGUAN).toContain(k);
      expect(
        c.konteks.bookings.length + c.konteks.sales_requests.length,
        `${c.id} harus punya pemicu booking/permintaan sales`,
      ).toBeGreaterThan(0);
      if (c.konteks.chat_messages.length > 0) sumber.chat += 1;
      if (c.konteks.rekomendasi_terakhir) sumber.rekomendasi += 1;
      if (c.konteks.bookings.length > 0) sumber.booking += 1;
      if (c.konteks.sales_requests.length > 0) sumber.permintaan_sales += 1;
    }
    expect(ids.size).toBe(30);
    // Skenario berasal dari campuran keempat jenis aktivitas.
    expect(sumber.chat).toBeGreaterThan(15);
    expect(sumber.rekomendasi).toBeGreaterThan(10);
    expect(sumber.booking).toBeGreaterThan(10);
    expect(sumber.permintaan_sales).toBeGreaterThan(10);
  });
});

describe("metrik evaluasi klasifikasi (PRD 5.4)", () => {
  it("prediksi sempurna → akurasi 1, macro-F1 1, exact match 1, lulus", () => {
    const rows = KATEGORI_KERAGUAN.flatMap((k) => [
      { aktual: k, prediksi: k, aktualLain: [] as KategoriKeraguan[], prediksiLain: [] },
      { aktual: k, prediksi: k, aktualLain: [] as KategoriKeraguan[], prediksiLain: [] },
    ]);
    const m = hitungMetrikKlasifikasi(rows);
    expect(m.total).toBe(10);
    expect(m.benarKategoriUtama).toBe(10);
    expect(m.akurasiKategoriUtama).toBe(1);
    expect(m.macroF1).toBeCloseTo(1, 8);
    expect(m.exactMatchHimpunan).toBe(1);
    expect(m.lulus).toBe(true);
  });

  it("menghitung akurasi, macro-F1, dan exact match himpunan secara manual", () => {
    const m = hitungMetrikKlasifikasi([
      { aktual: "baterai", prediksi: "baterai", aktualLain: [], prediksiLain: [] },
      { aktual: "baterai", prediksi: "harga", aktualLain: [], prediksiLain: [] },
      { aktual: "harga", prediksi: "harga", aktualLain: [], prediksiLain: [] },
      { aktual: "harga", prediksi: "harga", aktualLain: [], prediksiLain: [] },
    ]);
    expect(m.total).toBe(4);
    expect(m.benarKategoriUtama).toBe(3);
    expect(m.akurasiKategoriUtama).toBe(0.75);
    // baterai F1 = 2/3; harga F1 = 0.8; 3 kategori lain F1 = 0 → macro = 1.46667/5
    expect(m.perKategori.baterai.f1).toBeCloseTo(2 / 3, 8);
    expect(m.perKategori.harga.f1).toBeCloseTo(0.8, 8);
    expect(m.macroF1).toBeCloseTo((2 / 3 + 0.8) / 5, 8);
    expect(m.jumlahExactMatch).toBe(3);
    expect(m.exactMatchHimpunan).toBe(0.75);
    expect(m.confusion.baterai.harga).toBe(1);
    expect(m.lulusAkurasi).toBe(false); // 75% < 80%
    expect(m.lulus).toBe(false);
  });

  it("exact match himpunan membandingkan kategori utama + kategori lain", () => {
    const m = hitungMetrikKlasifikasi([
      {
        aktual: "baterai",
        prediksi: "baterai",
        aktualLain: ["harga"],
        prediksiLain: ["harga"],
      },
      {
        aktual: "baterai",
        prediksi: "baterai",
        aktualLain: ["harga"],
        prediksiLain: [],
      },
      {
        aktual: "baterai",
        prediksi: "baterai",
        aktualLain: [],
        prediksiLain: ["harga"],
      },
    ]);
    expect(m.benarKategoriUtama).toBe(3);
    expect(m.akurasiKategoriUtama).toBe(1);
    expect(m.jumlahExactMatch).toBe(1);
    expect(m.exactMatchHimpunan).toBeCloseTo(1 / 3, 8);
  });

  it("ambang sesuai PRD", () => {
    expect(AMBANG_KLASIFIKASI.minAkurasiKategoriUtama).toBe(0.8);
    expect(AMBANG_KLASIFIKASI.minMacroF1).toBe(0.75);
  });
});
