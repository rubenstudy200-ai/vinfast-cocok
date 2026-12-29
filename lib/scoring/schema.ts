import { z } from "zod";
import { DAYA_RUMAH_VA_OPTIONS } from "./constants";

/** Validasi input form rekomendasi (PRD 4.2 & 5.3). */
export const recommendationInputSchema = z.object({
  budget: z
    .number({ error: "Budget wajib berupa angka." })
    .int("Budget harus bilangan bulat rupiah.")
    .positive("Budget harus lebih dari 0.")
    .max(100_000_000_000, "Budget terlalu besar."),
  jarak_harian_km: z
    .number({ error: "Jarak harian wajib berupa angka." })
    .int("Jarak harian harus bilangan bulat km.")
    .positive("Jarak harian harus lebih dari 0.")
    .max(2000, "Jarak harian maksimal 2000 km."),
  penumpang: z
    .number({ error: "Jumlah penumpang wajib berupa angka." })
    .int("Jumlah penumpang harus bilangan bulat.")
    .min(1, "Penumpang minimal 1 orang.")
    .max(7, "Penumpang maksimal 7 orang."),
  daya_rumah_va: z
    .number({ error: "Daya rumah wajib dipilih." })
    .refine(
      (value) => (DAYA_RUMAH_VA_OPTIONS as readonly number[]).includes(value),
      "Daya rumah harus salah satu pilihan yang tersedia.",
    ),
});

export type RecommendationInputParsed = z.infer<typeof recommendationInputSchema>;
