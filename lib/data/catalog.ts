import "server-only";
import { unstable_cache } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Data katalog publik (model, dealer, jumlah dokumen aktif) yang sama untuk
 * semua pengguna. Di-cache lintas request (5 menit) dan diinvalidasi lewat tag
 * "catalog" setiap admin mengubah model/dealer/dokumen, agar halaman pembeli
 * tidak perlu round-trip ke database setiap kali dibuka.
 */

export type CatalogModel = {
  id: string;
  slug: string;
  nama: string;
  varian: string | null;
  harga_otr: number | string;
  kursi: number | null;
  baterai_kwh: number | string;
  jarak_tempuh_km: number | string;
  standar_jarak: string;
  gambar_url: string | null;
  diambil_pada: string | null;
  sumber_url: string | null;
};

export type CatalogDealer = {
  id: string;
  nama: string;
  kota: string;
  jam_buka: string;
  jam_tutup: string;
};

export const CATALOG_CACHE_TAG = "catalog";

export const getCatalogModels = unstable_cache(
  async (): Promise<CatalogModel[]> => {
    const supabase = createAdminClient();
    const { data, error } = await supabase
      .from("car_models")
      .select(
        "id, slug, nama, varian, harga_otr, kursi, baterai_kwh, jarak_tempuh_km, standar_jarak, gambar_url, diambil_pada, sumber_url",
      )
      .eq("aktif", true)
      .order("nama", { ascending: true })
      .order("varian", { ascending: true });
    if (error) {
      console.error("[catalog] model:", error.message);
      return [];
    }
    return (data ?? []) as unknown as CatalogModel[];
  },
  ["catalog-models"],
  { revalidate: 300, tags: [CATALOG_CACHE_TAG] },
);

export const getCatalogDealers = unstable_cache(
  async (): Promise<CatalogDealer[]> => {
    const supabase = createAdminClient();
    const { data, error } = await supabase
      .from("dealers")
      .select("id, nama, kota, jam_buka, jam_tutup")
      .eq("aktif", true)
      .order("nama");
    if (error) {
      console.error("[catalog] dealer:", error.message);
      return [];
    }
    return ((data ?? []) as unknown as Array<{
      id: string;
      nama: string;
      kota: string;
      jam_buka: string;
      jam_tutup: string;
    }>).map((d) => ({
      id: d.id,
      nama: d.nama,
      kota: d.kota,
      jam_buka: String(d.jam_buka),
      jam_tutup: String(d.jam_tutup),
    }));
  },
  ["catalog-dealers"],
  { revalidate: 300, tags: [CATALOG_CACHE_TAG] },
);

export const getActiveDocumentCount = unstable_cache(
  async (): Promise<number> => {
    const supabase = createAdminClient();
    const { count, error } = await supabase
      .from("documents")
      .select("id", { count: "exact", head: true })
      .eq("aktif", true);
    if (error) {
      console.error("[catalog] dokumen:", error.message);
      return 0;
    }
    return count ?? 0;
  },
  ["catalog-documents-count"],
  { revalidate: 300, tags: [CATALOG_CACHE_TAG] },
);
