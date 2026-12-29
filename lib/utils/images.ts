/**
 * Peta gambar resmi model VinFast yang sudah diunduh dari halaman resmi
 * vinfastauto.id ke public/images/vinfast. Varian `-900.webp` adalah versi
 * teroptimasi (lebar maks 900 px, WebP) agar halaman cepat dimuat. Slug lain
 * (mis. model baru dari admin) memakai gambar_url dari database; bila gagal
 * tampil placeholder.
 */
const LOCAL_MODEL_IMAGES: Record<string, string> = {
  "vf-3": "/images/vinfast/models/vf-3-900.webp",
  "vf-5-eco": "/images/vinfast/models/vf-5-eco-900.webp",
  "vf-e34": "/images/vinfast/models/vf-e34-900.webp",
  "vf-6-eco": "/images/vinfast/models/vf-6-eco-900.webp",
  "vf-6-plus": "/images/vinfast/models/vf-6-plus-900.webp",
  "vf-7-eco": "/images/vinfast/models/vf-7-eco-900.webp",
  "vf-7-plus": "/images/vinfast/models/vf-7-plus-900.webp",
  "limo-green": "/images/vinfast/models/limo-green-900.webp",
  "vf-mpv-7": "/images/vinfast/models/vf-mpv-7-900.webp",
};

export function modelImageSrc(model: {
  slug?: string | null;
  gambar_url?: string | null;
}): string | null {
  if (model.slug && LOCAL_MODEL_IMAGES[model.slug]) return LOCAL_MODEL_IMAGES[model.slug];
  return model.gambar_url?.trim() ? model.gambar_url : null;
}
