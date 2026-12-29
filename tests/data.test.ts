import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";

const root = process.cwd();

type Model = {
  slug: string;
  nama: string;
  harga_otr: number;
  harga_tanpa_baterai: number | null;
  kursi: number | null;
  jarak_tempuh_km: number;
  standar_jarak: string;
  baterai_kwh: number;
  daya_ac_kw: number | null;
  daya_dc_kw: number | null;
  waktu_charging_dc_menit: number | null;
  rentang_charging_dc: string | null;
  gambar_url: string;
  sumber_url: string;
  diambil_pada: string;
  aktif: boolean;
};

describe("data/models.json", () => {
  const models = JSON.parse(
    readFileSync(path.join(root, "data", "models.json"), "utf8"),
  ) as Model[];

  it("berisi 9 model unik dengan slug sesuai daftar PRD", () => {
    expect(models).toHaveLength(9);
    const slugs = models.map((m) => m.slug);
    expect(new Set(slugs).size).toBe(9);
    expect(slugs).toEqual([
      "vf-3",
      "vf-5-eco",
      "vf-e34",
      "vf-6-eco",
      "vf-6-plus",
      "vf-7-eco",
      "vf-7-plus",
      "limo-green",
      "vf-mpv-7",
    ]);
  });

  it("semua model memakai standar NEDC, aktif, dan punya sumber", () => {
    for (const m of models) {
      expect(m.standar_jarak).toBe("NEDC");
      expect(m.aktif).toBe(true);
      expect(m.sumber_url).toMatch(/^https:\/\/vinfastauto\.id\//);
      expect(m.gambar_url).toMatch(/^https:\/\//);
      expect(m.diambil_pada).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it("tidak mengisi daya DC dengan angka karangan (null sesuai sumber resmi)", () => {
    for (const m of models) {
      expect(m.daya_dc_kw).toBeNull();
    }
  });
});

describe("data/dealers.json", () => {
  it("berisi sampel dealer nyata dengan sumber yang jelas dan tanpa label dummy", () => {
    const dealers = JSON.parse(
      readFileSync(path.join(root, "data", "dealers.json"), "utf8"),
    ) as Array<{
      nama: string;
      kota: string;
      alamat: string;
      sumber: string;
      aktif: boolean;
    }>;
    expect(dealers.length).toBeGreaterThanOrEqual(3);
    for (const d of dealers) {
      expect(d.sumber.trim().length).toBeGreaterThan(10);
      expect(d.nama.toLowerCase()).not.toContain("dummy");
      expect(d.nama.toLowerCase()).not.toContain("simulasi");
      expect(d.kota.trim().length).toBeGreaterThan(0);
      expect(d.alamat.trim().length).toBeGreaterThan(0);
      expect(d.aktif).toBe(true);
    }
  });
});
