import { z } from "zod";
import { APP_ROLES } from "@/lib/auth/roles";
import { isValidTanggal, parseTimeToMinutes } from "@/lib/booking/time";

/** Skema validasi input CRUD admin (divalidasi ulang di server). */

const slugSchema = z
  .string()
  .trim()
  .min(1, "Slug wajib diisi.")
  .max(80, "Slug maksimal 80 karakter.")
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Slug hanya huruf kecil, angka, dan tanda hubung.");

const urlSchema = z.string().trim().url("URL harus diawali http:// atau https://");

const tanggalSchema = z
  .string()
  .trim()
  .refine(isValidTanggal, "Tanggal tidak valid (format YYYY-MM-DD).");

const timeSchema = z
  .string()
  .trim()
  .regex(/^\d{2}:\d{2}(?::\d{2})?$/, "Jam tidak valid (format HH:MM).")
  .refine((v) => parseTimeToMinutes(v) !== null, "Jam tidak valid (format HH:MM).");

const modelFields = {
  slug: slugSchema,
  nama: z.string().trim().min(1, "Nama model wajib diisi.").max(120),
  varian: z.string().trim().max(80).nullable().optional(),
  harga_otr: z
    .number({ error: "Harga OTR wajib berupa angka." })
    .int("Harga OTR harus bilangan bulat rupiah.")
    .positive("Harga OTR harus lebih dari 0."),
  harga_tanpa_baterai: z.number().int().positive().nullable().optional(),
  kursi: z.number().int().positive().max(60).nullable().optional(),
  jarak_tempuh_km: z
    .number({ error: "Jarak tempuh wajib berupa angka." })
    .int("Jarak tempuh harus bilangan bulat km.")
    .positive("Jarak tempuh harus lebih dari 0."),
  baterai_kwh: z
    .number({ error: "Kapasitas baterai wajib berupa angka." })
    .positive("Kapasitas baterai harus lebih dari 0.")
    .max(9999.99),
  daya_ac_kw: z.number().positive().max(9999.99).nullable().optional(),
  daya_dc_kw: z.number().positive().max(9999.99).nullable().optional(),
  waktu_charging_dc_menit: z.number().int().positive().nullable().optional(),
  rentang_charging_dc: z.string().trim().max(100).nullable().optional(),
  catatan_jarak: z.string().trim().max(1000).nullable().optional(),
  catatan_charging: z.string().trim().max(1000).nullable().optional(),
  konsumsi_kwh_per_100km: z.number().positive().max(9999.99).nullable().optional(),
  gambar_url: urlSchema,
  deskripsi: z.string().trim().min(1, "Deskripsi wajib diisi.").max(2000),
  sumber_url: urlSchema,
  diambil_pada: tanggalSchema,
  aktif: z.boolean().optional(),
};

export const modelCreateSchema = z.object(modelFields);
export const modelUpdateSchema = z
  .object(modelFields)
  .partial()
  .refine((v) => Object.keys(v).length > 0, "Tidak ada data yang diubah.");

export type ModelCreateInput = z.infer<typeof modelCreateSchema>;
export type ModelUpdateInput = z.infer<typeof modelUpdateSchema>;

const dealerFields = {
  nama: z.string().trim().min(1, "Nama dealer wajib diisi.").max(160),
  kota: z.string().trim().min(1, "Kota wajib diisi.").max(80),
  alamat: z.string().trim().max(300).nullable().optional(),
  telepon: z.string().trim().max(40).nullable().optional(),
  jam_buka: timeSchema,
  jam_tutup: timeSchema,
  aktif: z.boolean().optional(),
  sumber: z.string().trim().min(1).max(80).optional(),
};

export const dealerCreateSchema = z
  .object(dealerFields)
  .superRefine((val, ctx) => {
    const buka = parseTimeToMinutes(val.jam_buka);
    const tutup = parseTimeToMinutes(val.jam_tutup);
    if (buka !== null && tutup !== null && tutup <= buka) {
      ctx.addIssue({
        code: "custom",
        path: ["jam_tutup"],
        message: "Jam tutup harus setelah jam buka.",
      });
    }
  });
export const dealerUpdateSchema = z
  .object(dealerFields)
  .partial()
  .refine((v) => Object.keys(v).length > 0, "Tidak ada data yang diubah.");

export type DealerCreateInput = z.infer<typeof dealerCreateSchema>;
export type DealerUpdateInput = z.infer<typeof dealerUpdateSchema>;

const documentFields = {
  judul: z.string().trim().min(1, "Judul dokumen wajib diisi.").max(200),
  url_sumber: urlSchema,
  kategori: z.string().trim().min(1, "Kategori wajib diisi.").max(80),
  tanggal_ambil: tanggalSchema,
  isi_markdown: z.string().trim().min(1, "Isi Markdown wajib diisi.").max(200_000),
  aktif: z.boolean().optional(),
};

export const documentCreateSchema = z.object(documentFields);
export const documentUpdateSchema = z
  .object(documentFields)
  .partial()
  .refine((v) => Object.keys(v).length > 0, "Tidak ada data yang diubah.");

export type DocumentCreateInput = z.infer<typeof documentCreateSchema>;
export type DocumentUpdateInput = z.infer<typeof documentUpdateSchema>;

export const userRoleUpdateSchema = z.object({
  role: z.enum(APP_ROLES, { error: "Role tidak dikenal." }),
  dealer_id: z.string().uuid("Dealer tidak valid.").nullable().optional(),
});

export type UserRoleUpdateInput = z.infer<typeof userRoleUpdateSchema>;
