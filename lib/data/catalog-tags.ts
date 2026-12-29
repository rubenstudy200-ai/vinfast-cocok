import { revalidateTag } from "next/cache";

/**
 * Invalidasi cache katalog (model/dealer/dokumen) setelah admin mengubah data.
 * Dipanggil dari route handler admin; aman dipanggil berkali-kali.
 */
export function invalidateCatalogCache() {
  try {
    revalidateTag("catalog", { expire: 0 });
  } catch (err) {
    console.error("[catalog] gagal invalidasi cache:", err);
  }
}
