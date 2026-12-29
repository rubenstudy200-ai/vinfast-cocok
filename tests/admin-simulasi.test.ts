import { describe, expect, it } from "vitest";
import {
  hitungDistribusiKategori,
  hitungFunnel,
  parsePeriode,
  pasangkanPertanyaanChat,
  periodeSinceIso,
  urutkanModelTerpopuler,
  type ChatAssistantRow,
  type ChatUserRow,
} from "@/lib/admin/dashboard";
import { rapikanTeksOpsional } from "@/lib/admin/normalize";
import { bolehUbahRole, dealerUntukRole } from "@/lib/admin/rules";
import {
  dealerCreateSchema,
  dealerUpdateSchema,
  documentCreateSchema,
  documentUpdateSchema,
  modelCreateSchema,
  modelUpdateSchema,
  userRoleUpdateSchema,
} from "@/lib/admin/schemas";
import {
  BIAYA_DEFAULTS,
  hitungBiayaKepemilikan,
  validasiBiayaInput,
  type BiayaInput,
} from "@/lib/simulation/cost";

describe("simulasi biaya kepemilikan (PRD 5.5)", () => {
  const input: BiayaInput = {
    bateraiKwh: 40,
    rangeKm: 400,
    kmPerHari: 50,
    tarifListrikPerKwh: 1500,
    hargaBensinPerLiter: 10_000,
    konsumsiBensinPer100Km: 8,
    servisTahunanEv: 1_200_000,
    servisTahunanBensin: 3_600_000,
  };

  it("nilai default asumsi sesuai PRD", () => {
    expect(BIAYA_DEFAULTS.tarifListrikPerKwh).toBe(1444.7);
    expect(BIAYA_DEFAULTS.hargaBensinPerLiter).toBe(10_000);
    expect(BIAYA_DEFAULTS.konsumsiBensinPer100Km).toBe(8);
    expect(BIAYA_DEFAULTS.servisTahunanEv).toBe(1_500_000);
    expect(BIAYA_DEFAULTS.servisTahunanBensin).toBe(3_500_000);
    expect(BIAYA_DEFAULTS.asumsiLossPersen).toBe(10);
  });

  it("menghitung kWh/km, energi EV, BBM, servis, total bulan/tahun/5 tahun, penghematan", () => {
    const h = hitungBiayaKepemilikan(input);
    expect(h.kwhPerKm).toBeCloseTo(0.11, 10); // (40/400) × 1.1
    expect(h.energiEvPerBulan).toBeCloseTo(247_500, 6); // 50×30×0.11×1500
    expect(h.bbmPerBulan).toBeCloseTo(1_200_000, 6); // 50×30×0.08×10000
    expect(h.servisEvPerBulan).toBeCloseTo(100_000, 6);
    expect(h.servisBensinPerBulan).toBeCloseTo(300_000, 6);
    expect(h.evPerBulan).toBeCloseTo(347_500, 6);
    expect(h.bensinPerBulan).toBeCloseTo(1_500_000, 6);
    expect(h.evPerTahun).toBeCloseTo(4_170_000, 6);
    expect(h.bensinPerTahun).toBeCloseTo(18_000_000, 6);
    expect(h.evLimaTahun).toBeCloseTo(20_850_000, 6);
    expect(h.bensinLimaTahun).toBeCloseTo(90_000_000, 6);
    expect(h.penghematanPerBulan).toBeCloseTo(1_152_500, 6);
    expect(h.penghematanPerTahun).toBeCloseTo(13_830_000, 6);
    expect(h.penghematanLimaTahun).toBeCloseTo(69_150_000, 6);
    expect(h.evLebihHemat).toBe(true);
  });

  it("memakai faktor losses 10% (1,1) pada kWh/km", () => {
    const tanpaLoss = hitungBiayaKepemilikan({ ...input, bateraiKwh: 50, rangeKm: 400 });
    // (50/400) × 1.1 = 0.1375
    expect(tanpaLoss.kwhPerKm).toBeCloseTo(0.1375, 10);
  });

  it("menandai evLebihHemat false bila total EV 5 tahun lebih mahal", () => {
    const h = hitungBiayaKepemilikan({
      ...input,
      tarifListrikPerKwh: 100_000,
      servisTahunanEv: 50_000_000,
    });
    expect(h.penghematanLimaTahun).toBeLessThan(0);
    expect(h.evLebihHemat).toBe(false);
  });

  it("validasi menolak input nol/negatif/NaN dan menerima input valid", () => {
    expect(validasiBiayaInput(input)).toBeNull();
    expect(validasiBiayaInput({ ...input, kmPerHari: 0 })).toContain("Jarak tempuh harian");
    expect(validasiBiayaInput({ ...input, tarifListrikPerKwh: -1 })).toContain("Tarif listrik");
    expect(validasiBiayaInput({ ...input, hargaBensinPerLiter: Number.NaN })).toContain(
      "Harga bensin",
    );
    expect(validasiBiayaInput({ ...input, servisTahunanEv: 0 })).toContain("Servis tahunan EV");
  });
});

describe("helper dashboard admin (PRD 10)", () => {
  it("parsePeriode hanya menerima 7/30/90, default 30", () => {
    expect(parsePeriode("7")).toBe(7);
    expect(parsePeriode("30")).toBe(30);
    expect(parsePeriode("90")).toBe(90);
    expect(parsePeriode("14")).toBe(30);
    expect(parsePeriode(null)).toBe(30);
    expect(parsePeriode("abc")).toBe(30);
  });

  it("periodeSinceIso = sekarang − n hari", () => {
    const now = new Date("2026-12-29T12:00:00.000Z");
    expect(periodeSinceIso(7, now)).toBe("2026-12-22T12:00:00.000Z");
    expect(periodeSinceIso(30, now)).toBe("2026-11-29T12:00:00.000Z");
    expect(periodeSinceIso(90, now)).toBe("2026-09-30T12:00:00.000Z");
  });

  it("funnel: pengunjung unik dari anon_id page_view, konversi booking ÷ pengunjung", () => {
    const f = hitungFunnel({
      pageViewAnonIds: ["a", "a", "b", null, undefined, "  ", "c"],
      rekomendasiSelesai: 5,
      bookingDibuat: 1,
    });
    expect(f.pengunjungUnik).toBe(3);
    expect(f.rekomendasiSelesai).toBe(5);
    expect(f.bookingDibuat).toBe(1);
    expect(f.konversiPersen).toBe(33.3); // 1/3 × 100 dibulatkan 1 desimal
  });

  it("funnel tanpa pengunjung → konversi null", () => {
    const f = hitungFunnel({ pageViewAnonIds: [], rekomendasiSelesai: 0, bookingDibuat: 0 });
    expect(f.pengunjungUnik).toBe(0);
    expect(f.konversiPersen).toBeNull();
  });

  it("distribusi kategori: utama + kategori lain unik, stacked per tingkat minat", () => {
    const dist = hitungDistribusiKategori([
      {
        kategori_utama: "baterai",
        kategori_lain: ["charging_jarak", "baterai", "charging_jarak", "tidak-ada"],
        tingkat_minat: "tinggi",
      },
      { kategori_utama: "harga", kategori_lain: null, tingkat_minat: "sedang" },
      { kategori_utama: "charging_jarak", kategori_lain: ["harga"], tingkat_minat: "rendah" },
    ]);
    expect(dist.baterai).toEqual({
      utama: 1,
      lain: 0,
      total: 1,
      perTingkat: { tinggi: 1, sedang: 0, rendah: 0 },
    });
    expect(dist.charging_jarak).toEqual({
      utama: 1,
      lain: 1,
      total: 2,
      perTingkat: { tinggi: 1, sedang: 0, rendah: 1 },
    });
    expect(dist.harga).toEqual({
      utama: 1,
      lain: 1,
      total: 2,
      perTingkat: { tinggi: 0, sedang: 1, rendah: 1 },
    });
    expect(dist.purnajual_jual_kembali.total).toBe(0);
    expect(dist.lainnya.total).toBe(0);
  });

  it("model terpopuler: urut jumlah desc → id asc, dibatasi limit", () => {
    expect(urutkanModelTerpopuler(["b", "a", "b", "c", "a", "b"], 2)).toEqual([
      { modelId: "b", jumlah: 3 },
      { modelId: "a", jumlah: 2 },
    ]);
    expect(urutkanModelTerpopuler(["z", "y"], 5)).toEqual([
      { modelId: "y", jumlah: 1 },
      { modelId: "z", jumlah: 1 },
    ]);
  });

  it("pasangkan pertanyaan pengguna terakhir sebelum jawaban tidak_tahu/ditolak", () => {
    const assistants: ChatAssistantRow[] = [
      {
        id: "a2",
        session_id: "s1",
        isi: "Maaf, belum menemukan.",
        kategori_jawaban: "tidak_tahu",
        created_at: "2026-12-29T03:00:02Z",
      },
      {
        id: "a1",
        session_id: "s1",
        isi: "Di luar topik.",
        kategori_jawaban: "ditolak",
        created_at: "2026-12-29T03:00:05Z",
      },
      {
        id: "a3",
        session_id: "s2",
        isi: "Tidak tahu.",
        kategori_jawaban: "tidak_tahu",
        created_at: "2026-12-29T02:00:00Z",
      },
    ];
    const users: ChatUserRow[] = [
      {
        id: "u1",
        session_id: "s1",
        isi: "Berapa harga VF 9?",
        created_at: "2026-12-29T03:00:00Z",
      },
      {
        id: "u2",
        session_id: "s1",
        isi: "Ada promo apa?",
        created_at: "2026-12-29T03:00:03Z",
      },
      {
        id: "u3",
        session_id: "s1",
        isi: "Pertanyaan setelah jawaban (tidak dipakai)",
        created_at: "2026-12-29T03:00:09Z",
      },
    ];
    const hasil = pasangkanPertanyaanChat(assistants, users);
    expect(hasil.map((h) => h.id)).toEqual(["a1", "a2", "a3"]);
    expect(hasil.find((h) => h.id === "a2")?.pertanyaan).toBe("Berapa harga VF 9?");
    expect(hasil.find((h) => h.id === "a1")?.pertanyaan).toBe("Ada promo apa?");
    expect(hasil.find((h) => h.id === "a3")?.pertanyaan).toBe(
      "(pertanyaan tidak ditemukan)",
    );
    expect(hasil.find((h) => h.id === "a1")?.kategori_jawaban).toBe("ditolak");
  });
});

describe("validasi CRUD admin (Zod)", () => {
  const modelValid = {
    slug: "vf-8",
    nama: "VinFast VF 8",
    varian: null,
    harga_otr: 800_000_000,
    harga_tanpa_baterai: null,
    kursi: 5,
    jarak_tempuh_km: 471,
    baterai_kwh: 70.8,
    daya_ac_kw: 11,
    daya_dc_kw: null,
    waktu_charging_dc_menit: null,
    rentang_charging_dc: null,
    catatan_jarak: null,
    catatan_charging: null,
    konsumsi_kwh_per_100km: null,
    gambar_url: "https://example.com/vf8.png",
    deskripsi: "SUV listrik.",
    sumber_url: "https://vinfastauto.id/",
    diambil_pada: "2026-12-29",
    aktif: true,
  };

  it("model create valid & menolak slug/harga/url/tanggal tidak valid", () => {
    expect(modelCreateSchema.safeParse(modelValid).success).toBe(true);
    expect(modelCreateSchema.safeParse({ ...modelValid, slug: "VF 8" }).success).toBe(false);
    expect(modelCreateSchema.safeParse({ ...modelValid, slug: "vf-8" }).success).toBe(true);
    expect(modelCreateSchema.safeParse({ ...modelValid, harga_otr: 0 }).success).toBe(false);
    expect(modelCreateSchema.safeParse({ ...modelValid, harga_otr: 1.5 }).success).toBe(false);
    expect(modelCreateSchema.safeParse({ ...modelValid, gambar_url: "bukan-url" }).success).toBe(
      false,
    );
    expect(modelCreateSchema.safeParse({ ...modelValid, diambil_pada: "2026-02-30" }).success).toBe(
      false,
    );
  });

  it("model update partial menerima {aktif} dan menolak objek kosong", () => {
    expect(modelUpdateSchema.safeParse({ aktif: false }).success).toBe(true);
    expect(modelUpdateSchema.safeParse({ harga_otr: 700_000_000 }).success).toBe(true);
    expect(modelUpdateSchema.safeParse({}).success).toBe(false);
    expect(modelUpdateSchema.safeParse({ harga_otr: -5 }).success).toBe(false);
  });

  const dealerValid = {
    nama: "Dealer Baru",
    kota: "Jakarta",
    alamat: null,
    telepon: null,
    jam_buka: "08:00",
    jam_tutup: "17:00",
    aktif: true,
    sumber: "dummy simulasi",
  };

  it("dealer create menolak jam tutup ≤ jam buka & format jam salah", () => {
    expect(dealerCreateSchema.safeParse(dealerValid).success).toBe(true);
    expect(
      dealerCreateSchema.safeParse({ ...dealerValid, jam_tutup: "08:00" }).success,
    ).toBe(false);
    expect(
      dealerCreateSchema.safeParse({ ...dealerValid, jam_buka: "17:00", jam_tutup: "08:00" })
        .success,
    ).toBe(false);
    expect(dealerCreateSchema.safeParse({ ...dealerValid, jam_buka: "8:00" }).success).toBe(false);
    expect(dealerUpdateSchema.safeParse({ aktif: false }).success).toBe(true);
    expect(dealerUpdateSchema.safeParse({}).success).toBe(false);
  });

  it("dokumen create/update memvalidasi markdown & field wajib", () => {
    const doc = {
      judul: "Harga VF 5",
      url_sumber: "https://vinfastauto.id/id/price-list",
      kategori: "harga",
      tanggal_ambil: "2026-12-29",
      isi_markdown: "# Harga\nIsi dokumen.",
      aktif: true,
    };
    expect(documentCreateSchema.safeParse(doc).success).toBe(true);
    expect(documentCreateSchema.safeParse({ ...doc, isi_markdown: "   " }).success).toBe(false);
    expect(documentCreateSchema.safeParse({ ...doc, judul: "" }).success).toBe(false);
    expect(documentUpdateSchema.safeParse({ aktif: false }).success).toBe(true);
    expect(documentUpdateSchema.safeParse({}).success).toBe(false);
  });

  it("update role pengguna memvalidasi role & uuid dealer", () => {
    expect(userRoleUpdateSchema.safeParse({ role: "sales" }).success).toBe(true);
    expect(
      userRoleUpdateSchema.safeParse({
        role: "sales",
        dealer_id: "11111111-1111-4111-8111-111111111111",
      }).success,
    ).toBe(true);
    expect(userRoleUpdateSchema.safeParse({ role: "admin", dealer_id: null }).success).toBe(true);
    expect(userRoleUpdateSchema.safeParse({ role: "superadmin" }).success).toBe(false);
    expect(userRoleUpdateSchema.safeParse({ role: "sales", dealer_id: "abc" }).success).toBe(false);
  });
});

describe("aturan admin & normalisasi", () => {
  it("admin terakhir tidak dapat diturunkan; admin lain boleh", () => {
    expect(bolehUbahRole({ roleLama: "admin", roleBaru: "pembeli", jumlahAdminLain: 0 }).ok).toBe(
      false,
    );
    expect(bolehUbahRole({ roleLama: "admin", roleBaru: "pembeli", jumlahAdminLain: 1 }).ok).toBe(
      true,
    );
    expect(bolehUbahRole({ roleLama: "admin", roleBaru: "admin", jumlahAdminLain: 0 }).ok).toBe(
      true,
    );
    expect(bolehUbahRole({ roleLama: "pembeli", roleBaru: "sales", jumlahAdminLain: 0 }).ok).toBe(
      true,
    );
  });

  it("dealerUntukRole: sales wajib dealer, role lain dealer null", () => {
    expect(dealerUntukRole("sales", null)).toMatchObject({ ok: false });
    expect(dealerUntukRole("sales", "d1")).toEqual({ ok: true, dealerId: "d1" });
    expect(dealerUntukRole("pembeli", "d1")).toEqual({ ok: true, dealerId: null });
    expect(dealerUntukRole("admin", "d1")).toEqual({ ok: true, dealerId: null });
  });

  it("rapikanTeksOpsional mengubah string kosong/spasi menjadi null", () => {
    expect(rapikanTeksOpsional("  halo ")).toBe("halo");
    expect(rapikanTeksOpsional("   ")).toBeNull();
    expect(rapikanTeksOpsional(null)).toBeNull();
    expect(rapikanTeksOpsional(undefined)).toBeNull();
  });
});
