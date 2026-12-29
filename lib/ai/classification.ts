/**
 * STUB (Langkah 6): klasifikasi prospek SENGAJA belum diimplementasikan.
 * Mengembalikan null. Implementasi LLM (JSON mode + Zod) untuk kategori
 * keraguan dan aturan tingkat_minat dikerjakan seluruhnya di Langkah 8.
 */
export async function klasifikasiProspek(userId: string): Promise<null> {
  void userId;
  return null;
}

/**
 * STUB (Langkah 7): hitung ulang `tingkat_minat` dipanggil setiap booking
 * dibuat atau statusnya berubah (dan saat `sales_requests` dibuat).
 * Aturan lengkap (tinggi/sedang/rendah + upsert concerns) dikerjakan di
 * Langkah 8; untuk sekarang hanya antarmuka yang disiapkan.
 */
export async function recomputeTingkatMinat(userId: string): Promise<null> {
  void userId;
  return null;
}
