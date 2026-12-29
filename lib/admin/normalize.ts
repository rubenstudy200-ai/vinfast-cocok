import { normalizeSlot } from "@/lib/booking/time";
import type {
  DealerCreateInput,
  DocumentCreateInput,
  ModelCreateInput,
} from "./schemas";

/** Normalisasi payload tervalidasi sebelum ditulis ke database. */

export function rapikanTeksOpsional(value: string | null | undefined): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function rapikanModelData(input: ModelCreateInput) {
  return {
    slug: input.slug.trim(),
    nama: input.nama.trim(),
    varian: rapikanTeksOpsional(input.varian),
    harga_otr: input.harga_otr,
    harga_tanpa_baterai: input.harga_tanpa_baterai ?? null,
    kursi: input.kursi ?? null,
    jarak_tempuh_km: input.jarak_tempuh_km,
    standar_jarak: "NEDC",
    baterai_kwh: input.baterai_kwh,
    daya_ac_kw: input.daya_ac_kw ?? null,
    daya_dc_kw: input.daya_dc_kw ?? null,
    waktu_charging_dc_menit: input.waktu_charging_dc_menit ?? null,
    rentang_charging_dc: rapikanTeksOpsional(input.rentang_charging_dc),
    catatan_jarak: rapikanTeksOpsional(input.catatan_jarak),
    catatan_charging: rapikanTeksOpsional(input.catatan_charging),
    konsumsi_kwh_per_100km: input.konsumsi_kwh_per_100km ?? null,
    gambar_url: input.gambar_url.trim(),
    deskripsi: input.deskripsi.trim(),
    sumber_url: input.sumber_url.trim(),
    diambil_pada: input.diambil_pada.trim(),
    aktif: input.aktif ?? true,
  };
}

export function rapikanDealerData(input: DealerCreateInput) {
  return {
    nama: input.nama.trim(),
    kota: input.kota.trim(),
    alamat: rapikanTeksOpsional(input.alamat),
    telepon: rapikanTeksOpsional(input.telepon),
    jam_buka: normalizeSlot(input.jam_buka) ?? "08:00:00",
    jam_tutup: normalizeSlot(input.jam_tutup) ?? "17:00:00",
    aktif: input.aktif ?? true,
    sumber: input.sumber?.trim() || "dummy simulasi",
  };
}

export function rapikanDokumenData(input: DocumentCreateInput) {
  return {
    judul: input.judul.trim(),
    url_sumber: input.url_sumber.trim(),
    kategori: input.kategori.trim(),
    tanggal_ambil: input.tanggal_ambil.trim(),
    isi_markdown: input.isi_markdown,
    aktif: input.aktif ?? true,
  };
}
