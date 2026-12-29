import { describe, expect, it } from "vitest";
import {
  buildBookingCreatedNotifications,
  buildStatusChangeMessage,
  buildStatusChangedNotification,
  type BookingNotificationContext,
} from "@/lib/booking/notifications";
import {
  bookingSlotsQuerySchema,
  bookingStatusSchema,
  createBookingSchema,
} from "@/lib/booking/schema";
import {
  availableActions,
  evaluateTransition,
  type BookingAction,
  type BookingStatus,
} from "@/lib/booking/status";
import {
  buildSlotAvailability,
  formatMinutesToTime,
  generateSlots,
  isBookingInPast,
  isSlotInSchedule,
  isValidTanggal,
  normalizeSlot,
  nowWibMinutes,
  parseTimeToMinutes,
  slotKey,
  todayWib,
} from "@/lib/booking/time";

describe("tanggal & jam WIB", () => {
  it("todayWib memakai batas hari WIB (UTC+7)", () => {
    expect(todayWib(new Date("2026-12-29T16:59:59Z"))).toBe("2026-12-29");
    expect(todayWib(new Date("2026-12-29T17:00:00Z"))).toBe("2026-12-30");
    expect(todayWib(new Date("2026-12-29T00:00:00Z"))).toBe("2026-12-29");
  });

  it("nowWibMinutes menghitung menit sejak tengah malam WIB", () => {
    expect(nowWibMinutes(new Date("2026-12-29T01:30:00Z"))).toBe(8 * 60 + 30);
    expect(nowWibMinutes(new Date("2026-12-29T17:05:00Z"))).toBe(5);
  });

  it("isValidTanggal menolak format/tanggal tidak nyata", () => {
    expect(isValidTanggal("2026-12-29")).toBe(true);
    expect(isValidTanggal("2026-02-29")).toBe(false);
    expect(isValidTanggal("2024-02-29")).toBe(true);
    expect(isValidTanggal("2026-13-01")).toBe(false);
    expect(isValidTanggal("29-12-2026")).toBe(false);
  });

  it("parse/format jam menerima HH:MM dan HH:MM:SS", () => {
    expect(parseTimeToMinutes("08:30")).toBe(510);
    expect(parseTimeToMinutes("08:30:00")).toBe(510);
    expect(parseTimeToMinutes("24:00")).toBeNull();
    expect(parseTimeToMinutes("abc")).toBeNull();
    expect(formatMinutesToTime(510)).toBe("08:30");
    expect(normalizeSlot("8:05")).toBe("08:05:00");
    expect(slotKey("08:30:00")).toBe("08:30");
    expect(normalizeSlot("25:00")).toBeNull();
  });
});

describe("slot jadwal dealer", () => {
  it("dibuat dari jam_buka sampai jam_tutup dengan durasi 60 menit", () => {
    expect(generateSlots("08:00", "17:00")).toEqual([
      "08:00",
      "09:00",
      "10:00",
      "11:00",
      "12:00",
      "13:00",
      "14:00",
      "15:00",
      "16:00",
    ]);
    expect(generateSlots("08:30", "17:30")).toEqual([
      "08:30",
      "09:30",
      "10:30",
      "11:30",
      "12:30",
      "13:30",
      "14:30",
      "15:30",
      "16:30",
    ]);
    // 08:00–16:30 → slot terakhir 15:00 (15:00 + 60 menit = 16:00 ≤ 16:30)
    expect(generateSlots("08:00:00", "16:30:00")).toEqual([
      "08:00",
      "09:00",
      "10:00",
      "11:00",
      "12:00",
      "13:00",
      "14:00",
      "15:00",
    ]);
  });

  it("jadwal tidak valid → kosong", () => {
    expect(generateSlots("17:00", "08:00")).toEqual([]);
    expect(generateSlots("08:00", "08:00")).toEqual([]);
    expect(generateSlots("08:00", "08:30")).toEqual([]);
    expect(generateSlots("x", "17:00")).toEqual([]);
  });

  it("isSlotInSchedule hanya menerima slot sesuai jadwal", () => {
    expect(isSlotInSchedule("08:00", "08:00", "17:00")).toBe(true);
    expect(isSlotInSchedule("16:00:00", "08:00", "17:00")).toBe(true);
    expect(isSlotInSchedule("16:30", "08:00", "17:00")).toBe(false);
    expect(isSlotInSchedule("07:30", "08:00", "17:00")).toBe(false);
    expect(isSlotInSchedule("25:00", "08:00", "17:00")).toBe(false);
  });
});

describe("validasi jadwal masa lalu", () => {
  // 2026-12-29 10:00 WIB
  const now = new Date("2026-12-29T03:00:00Z");

  it("tanggal sebelum hari ini WIB ditolak", () => {
    expect(isBookingInPast("2026-12-28", "16:00", now)).toBe(true);
  });

  it("hari ini: slot yang sudah lewat atau sedang berjalan ditolak", () => {
    expect(isBookingInPast("2026-12-29", "09:00", now)).toBe(true);
    expect(isBookingInPast("2026-12-29", "10:00", now)).toBe(true);
    expect(isBookingInPast("2026-12-29", "10:30", now)).toBe(false);
    expect(isBookingInPast("2026-12-29", "11:00", now)).toBe(false);
  });

  it("tanggal setelah hari ini selalu boleh", () => {
    expect(isBookingInPast("2026-12-30", "08:00", now)).toBe(false);
    expect(isBookingInPast("2027-01-05", "08:00", now)).toBe(false);
  });

  it("slot tidak valid dianggap lewat", () => {
    expect(isBookingInPast("2026-12-29", "xx", now)).toBe(true);
  });
});

describe("ketersediaan slot", () => {
  // 2026-12-29 10:00 WIB
  const now = new Date("2026-12-29T03:00:00Z");

  it("menandai slot lewat & terisi, sisanya tersedia", () => {
    const slots = buildSlotAvailability({
      jamBuka: "08:00",
      jamTutup: "13:00",
      tanggal: "2026-12-29",
      bookedSlots: ["10:00:00", "12:00"],
      now,
    });
    expect(slots).toEqual([
      { slot: "08:00", tersedia: false, alasan: "lewat" },
      { slot: "09:00", tersedia: false, alasan: "lewat" },
      { slot: "10:00", tersedia: false, alasan: "lewat" },
      { slot: "11:00", tersedia: true, alasan: null },
      { slot: "12:00", tersedia: false, alasan: "terisi" },
    ]);
  });

  it("tanggal mendatang: slot terisi tidak tersedia, lainnya tersedia", () => {
    const slots = buildSlotAvailability({
      jamBuka: "08:00",
      jamTutup: "11:00",
      tanggal: "2026-12-30",
      bookedSlots: ["08:00:00", "tidak-valid"],
      now,
    });
    expect(slots).toEqual([
      { slot: "08:00", tersedia: false, alasan: "terisi" },
      { slot: "09:00", tersedia: true, alasan: null },
      { slot: "10:00", tersedia: true, alasan: null },
    ]);
  });
});

describe("matriks transisi status booking per role", () => {
  const base = {
    adalahPemilik: true,
    salesDealerTerkait: true,
  };

  it("diajukan → dikonfirmasi hanya sales dealer terkait & admin", () => {
    expect(
      evaluateTransition({ ...base, statusLama: "diajukan", aksi: "konfirmasi", role: "sales" }),
    ).toEqual({ ok: true, statusBaru: "dikonfirmasi" });
    expect(
      evaluateTransition({ ...base, statusLama: "diajukan", aksi: "konfirmasi", role: "admin" }),
    ).toEqual({ ok: true, statusBaru: "dikonfirmasi" });

    const pembeli = evaluateTransition({
      ...base,
      statusLama: "diajukan",
      aksi: "konfirmasi",
      role: "pembeli",
    });
    expect(pembeli.ok).toBe(false);
    if (!pembeli.ok) expect(pembeli.code).toBe("role_tidak_diizinkan");

    const salesLain = evaluateTransition({
      ...base,
      salesDealerTerkait: false,
      statusLama: "diajukan",
      aksi: "konfirmasi",
      role: "sales",
    });
    expect(salesLain.ok).toBe(false);
  });

  it("diajukan → batal boleh pembeli pemilik, sales dealer terkait, admin", () => {
    expect(
      evaluateTransition({ ...base, statusLama: "diajukan", aksi: "batal", role: "pembeli" }),
    ).toEqual({ ok: true, statusBaru: "batal" });
    expect(
      evaluateTransition({ ...base, statusLama: "diajukan", aksi: "batal", role: "sales" }),
    ).toEqual({ ok: true, statusBaru: "batal" });
    expect(
      evaluateTransition({ ...base, statusLama: "diajukan", aksi: "batal", role: "admin" }),
    ).toEqual({ ok: true, statusBaru: "batal" });

    const pembeliLain = evaluateTransition({
      ...base,
      adalahPemilik: false,
      statusLama: "diajukan",
      aksi: "batal",
      role: "pembeli",
    });
    expect(pembeliLain.ok).toBe(false);

    const salesLain = evaluateTransition({
      ...base,
      salesDealerTerkait: false,
      statusLama: "diajukan",
      aksi: "batal",
      role: "sales",
    });
    expect(salesLain.ok).toBe(false);
  });

  it("dikonfirmasi → selesai hanya sales dealer terkait & admin", () => {
    expect(
      evaluateTransition({ ...base, statusLama: "dikonfirmasi", aksi: "selesaikan", role: "sales" }),
    ).toEqual({ ok: true, statusBaru: "selesai" });
    expect(
      evaluateTransition({ ...base, statusLama: "dikonfirmasi", aksi: "selesaikan", role: "admin" }),
    ).toEqual({ ok: true, statusBaru: "selesai" });

    expect(
      evaluateTransition({
        ...base,
        statusLama: "dikonfirmasi",
        aksi: "selesaikan",
        role: "pembeli",
      }).ok,
    ).toBe(false);
    expect(
      evaluateTransition({
        ...base,
        salesDealerTerkait: false,
        statusLama: "dikonfirmasi",
        aksi: "selesaikan",
        role: "sales",
      }).ok,
    ).toBe(false);
  });

  it("dikonfirmasi → batal boleh pembeli pemilik, sales dealer terkait, admin", () => {
    expect(
      evaluateTransition({ ...base, statusLama: "dikonfirmasi", aksi: "batal", role: "pembeli" }),
    ).toEqual({ ok: true, statusBaru: "batal" });
    expect(
      evaluateTransition({ ...base, statusLama: "dikonfirmasi", aksi: "batal", role: "sales" }),
    ).toEqual({ ok: true, statusBaru: "batal" });
    expect(
      evaluateTransition({ ...base, statusLama: "dikonfirmasi", aksi: "batal", role: "admin" }),
    ).toEqual({ ok: true, statusBaru: "batal" });
    expect(
      evaluateTransition({
        ...base,
        adalahPemilik: false,
        statusLama: "dikonfirmasi",
        aksi: "batal",
        role: "pembeli",
      }).ok,
    ).toBe(false);
  });

  it("selesai & batal bersifat final; kombinasi aksi lain ditolak transisi_tidak_sah", () => {
    const finalStatuses: BookingStatus[] = ["selesai", "batal"];
    const actions: BookingAction[] = ["konfirmasi", "selesaikan", "batal"];
    for (const statusLama of finalStatuses) {
      for (const aksi of actions) {
        const result = evaluateTransition({
          ...base,
          statusLama,
          aksi,
          role: "admin",
        });
        expect(result.ok, `${statusLama} ${aksi}`).toBe(false);
        if (!result.ok) expect(result.code).toBe("transisi_tidak_sah");
      }
    }

    expect(
      evaluateTransition({ ...base, statusLama: "dikonfirmasi", aksi: "konfirmasi", role: "admin" }),
    ).toMatchObject({ ok: false, code: "transisi_tidak_sah" });
    expect(
      evaluateTransition({ ...base, statusLama: "diajukan", aksi: "selesaikan", role: "admin" }),
    ).toMatchObject({ ok: false, code: "transisi_tidak_sah" });
    expect(
      evaluateTransition({ ...base, statusLama: "selesai", aksi: "batal", role: "pembeli" }),
    ).toMatchObject({ ok: false, code: "transisi_tidak_sah" });
  });

  it("availableActions mengembalikan aksi sesuai peran & status", () => {
    expect(
      availableActions({
        status: "diajukan",
        role: "pembeli",
        adalahPemilik: true,
        salesDealerTerkait: false,
      }),
    ).toEqual(["batal"]);
    expect(
      availableActions({
        status: "diajukan",
        role: "sales",
        adalahPemilik: false,
        salesDealerTerkait: true,
      }),
    ).toEqual(["konfirmasi", "batal"]);
    expect(
      availableActions({
        status: "dikonfirmasi",
        role: "sales",
        adalahPemilik: false,
        salesDealerTerkait: true,
      }),
    ).toEqual(["selesaikan", "batal"]);
    expect(
      availableActions({
        status: "selesai",
        role: "sales",
        adalahPemilik: false,
        salesDealerTerkait: true,
      }),
    ).toEqual([]);
  });
});

describe("validasi input booking (Zod)", () => {
  const valid = {
    model_id: "11111111-1111-4111-8111-111111111111",
    dealer_id: "22222222-2222-4222-8222-222222222222",
    tanggal: "2026-12-30",
    slot: "10:00",
    nama: "  Budi Pembeli  ",
    telepon: "  0812-3456-7890  ",
    catatan: "  ingin test varian Plus  ",
    consent: true,
  };

  it("menerima input valid & merapikan catatan", () => {
    const parsed = createBookingSchema.safeParse(valid);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.catatan).toBe("ingin test varian Plus");
      expect(parsed.data.nama).toBe("Budi Pembeli");
      expect(parsed.data.telepon).toBe("0812-3456-7890");
      expect(parsed.data.consent).toBe(true);
    }
  });

  it("consent wajib true (false / hilang ditolak)", () => {
    expect(createBookingSchema.safeParse({ ...valid, consent: false }).success).toBe(false);
    expect(createBookingSchema.safeParse({ ...valid, consent: "true" }).success).toBe(false);
    const { consent: _drop, ...withoutConsent } = valid;
    void _drop;
    expect(createBookingSchema.safeParse(withoutConsent).success).toBe(false);
  });

  it("menolak id, tanggal, slot, dan catatan tidak valid", () => {
    expect(createBookingSchema.safeParse({ ...valid, model_id: "abc" }).success).toBe(false);
    expect(createBookingSchema.safeParse({ ...valid, dealer_id: "abc" }).success).toBe(false);
    expect(createBookingSchema.safeParse({ ...valid, tanggal: "2026-02-30" }).success).toBe(false);
    expect(createBookingSchema.safeParse({ ...valid, slot: "25:00" }).success).toBe(false);
    // Nomor telepon wajib diisi (bukan opsional).
    expect(createBookingSchema.safeParse({ ...valid, telepon: "" }).success).toBe(false);
    expect(createBookingSchema.safeParse({ ...valid, telepon: "   " }).success).toBe(false);
    expect(createBookingSchema.safeParse({ ...valid, telepon: null }).success).toBe(false);
    expect(createBookingSchema.safeParse({ ...valid, telepon: "123" }).success).toBe(false);
    expect(createBookingSchema.safeParse({ ...valid, telepon: "081234567890" }).success).toBe(true);
    expect(createBookingSchema.safeParse({ ...valid, catatan: "x".repeat(501) }).success).toBe(
      false,
    );
    expect(createBookingSchema.safeParse({ ...valid, catatan: "x".repeat(500) }).success).toBe(true);
  });

  it("catatan kosong / null dinormalisasi menjadi null", () => {
    const a = createBookingSchema.safeParse({ ...valid, catatan: "   " });
    expect(a.success && a.data.catatan).toBeNull();
    const b = createBookingSchema.safeParse({ ...valid, catatan: null });
    expect(b.success && b.data.catatan).toBeNull();
    const c = createBookingSchema.safeParse({ ...valid, catatan: undefined });
    expect(c.success && c.data.catatan).toBeNull();
  });

  it("schema aksi status & query slot", () => {
    expect(bookingStatusSchema.safeParse({ aksi: "konfirmasi" }).success).toBe(true);
    expect(bookingStatusSchema.safeParse({ aksi: "selesaikan" }).success).toBe(true);
    expect(bookingStatusSchema.safeParse({ aksi: "batal" }).success).toBe(true);
    expect(bookingStatusSchema.safeParse({ aksi: "hapus" }).success).toBe(false);

    expect(
      bookingSlotsQuerySchema.safeParse({
        dealerId: valid.dealer_id,
        tanggal: "2026-12-30",
      }).success,
    ).toBe(true);
    expect(
      bookingSlotsQuerySchema.safeParse({ dealerId: "x", tanggal: "2026-12-30" }).success,
    ).toBe(false);
  });
});

describe("notifikasi booking", () => {
  const ctx: BookingNotificationContext = {
    bookingId: "booking-1",
    userId: "user-pembeli",
    pembeliNama: "Budi Pembeli",
    modelNama: "VinFast VF 6 Eco",
    dealerNama: "Dealer Simulasi Jakarta Selatan (dummy)",
    tanggal: "2026-12-30",
    slot: "10:00:00",
  };

  it("saat booking dibuat: booking_baru untuk tiap sales dealer + status_booking untuk pembeli", () => {
    const rows = buildBookingCreatedNotifications(ctx, ["sales-1", "sales-2"]);
    expect(rows).toHaveLength(3);
    const forSales = rows.filter((r) => r.tipe === "booking_baru");
    expect(forSales.map((r) => r.user_id)).toEqual(["sales-1", "sales-2"]);
    expect(forSales[0].link).toBe("/sales/booking");
    expect(forSales[0].judul).toBe("Booking test drive baru");
    expect(forSales[0].isi).toContain("Budi Pembeli");
    expect(forSales[0].isi).toContain("VinFast VF 6 Eco");
    expect(forSales[0].isi).toContain("30 Desember 2026 pukul 10:00 WIB");
    expect(forSales[0].dibaca).toBe(false);

    const forPembeli = rows.filter((r) => r.tipe === "status_booking");
    expect(forPembeli).toHaveLength(1);
    expect(forPembeli[0].user_id).toBe("user-pembeli");
    expect(forPembeli[0].link).toBe("/booking/booking-1");
    expect(forPembeli[0].isi).toContain("30 Desember 2026 pukul 10:00 WIB");
  });

  it("tanpa sales di dealer tetap membuat notifikasi pembeli", () => {
    const rows = buildBookingCreatedNotifications(ctx, []);
    expect(rows).toHaveLength(1);
    expect(rows[0].tipe).toBe("status_booking");
  });

  it("notifikasi perubahan status untuk pembeli sesuai status baru", () => {
    const konfirmasi = buildStatusChangedNotification(ctx, "dikonfirmasi");
    expect(konfirmasi.tipe).toBe("status_booking");
    expect(konfirmasi.user_id).toBe("user-pembeli");
    expect(konfirmasi.link).toBe("/booking/booking-1");
    expect(konfirmasi.judul).toBe("Booking dikonfirmasi");
    expect(konfirmasi.isi).toContain("telah dikonfirmasi dealer");

    expect(buildStatusChangeMessage(ctx, "selesai")).toContain("telah selesai");
    expect(buildStatusChangeMessage(ctx, "batal")).toContain("telah dibatalkan");
    expect(buildStatusChangeMessage(ctx, "batal")).toContain("30 Desember 2026 pukul 10:00 WIB");
    expect(buildStatusChangedNotification(ctx, "batal").judul).toBe("Booking batal");
  });
});
