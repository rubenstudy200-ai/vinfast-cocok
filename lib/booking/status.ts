import type { AppRole } from "@/lib/auth/roles";

/** Status & transisi booking (PRD 4.2). Murni, dipakai server & UI. */

export const BOOKING_STATUSES = ["diajukan", "dikonfirmasi", "selesai", "batal"] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const BOOKING_ACTIONS = ["konfirmasi", "selesaikan", "batal"] as const;
export type BookingAction = (typeof BOOKING_ACTIONS)[number];

export const STATUS_LABEL: Record<BookingStatus, string> = {
  diajukan: "Diajukan",
  dikonfirmasi: "Dikonfirmasi",
  selesai: "Selesai",
  batal: "Batal",
};

export const AKSI_LABEL: Record<BookingAction, string> = {
  konfirmasi: "Konfirmasi",
  selesaikan: "Tandai selesai",
  batal: "Batalkan",
};

export const STATUS_BADGE_CLASS: Record<BookingStatus, string> = {
  diajukan: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
  dikonfirmasi: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300",
  selesai: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  batal: "bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
};

export function isBookingStatus(value: unknown): value is BookingStatus {
  return typeof value === "string" && (BOOKING_STATUSES as readonly string[]).includes(value);
}

export function isBookingAction(value: unknown): value is BookingAction {
  return typeof value === "string" && (BOOKING_ACTIONS as readonly string[]).includes(value);
}

type TransitionRule = {
  ke: BookingStatus;
  roles: readonly AppRole[];
  /** Pembeli hanya boleh bila pemilik booking (dicek terpisah). */
  pembeliHarusPemilik: boolean;
};

/**
 * Matriks transisi sah (PRD 4.2):
 * - diajukan → dikonfirmasi: sales dealer terkait, admin
 * - diajukan → batal: pembeli pemilik, sales dealer terkait, admin
 * - dikonfirmasi → selesai: sales dealer terkait, admin
 * - dikonfirmasi → batal: pembeli pemilik, sales dealer terkait, admin
 * - selesai / batal: final
 */
const TRANSITIONS: Record<
  BookingStatus,
  Partial<Record<BookingAction, TransitionRule>>
> = {
  diajukan: {
    konfirmasi: {
      ke: "dikonfirmasi",
      roles: ["sales", "admin"],
      pembeliHarusPemilik: false,
    },
    batal: {
      ke: "batal",
      roles: ["pembeli", "sales", "admin"],
      pembeliHarusPemilik: true,
    },
  },
  dikonfirmasi: {
    selesaikan: {
      ke: "selesai",
      roles: ["sales", "admin"],
      pembeliHarusPemilik: false,
    },
    batal: {
      ke: "batal",
      roles: ["pembeli", "sales", "admin"],
      pembeliHarusPemilik: true,
    },
  },
  selesai: {},
  batal: {},
};

export type TransitionContext = {
  statusLama: BookingStatus;
  aksi: BookingAction;
  role: AppRole;
  /** True bila pengguna adalah pembeli pemilik booking. */
  adalahPemilik: boolean;
  /** True bila pengguna sales yang dealer_id-nya sama dengan booking.dealer_id. */
  salesDealerTerkait: boolean;
};

export type TransitionResult =
  | { ok: true; statusBaru: BookingStatus }
  | { ok: false; code: "transisi_tidak_sah" | "role_tidak_diizinkan"; error: string };

/** Validasi transisi + role di server (PRD 4.2). */
export function evaluateTransition(ctx: TransitionContext): TransitionResult {
  const rule = TRANSITIONS[ctx.statusLama]?.[ctx.aksi];
  if (!rule) {
    const label = STATUS_LABEL[ctx.statusLama];
    if (ctx.statusLama === "selesai" || ctx.statusLama === "batal") {
      return {
        ok: false,
        code: "transisi_tidak_sah",
        error: `Booking berstatus ${label} bersifat final dan tidak dapat diubah lagi.`,
      };
    }
    return {
      ok: false,
      code: "transisi_tidak_sah",
      error: `Transisi dari status ${label} dengan aksi ${AKSI_LABEL[ctx.aksi]} tidak diizinkan.`,
    };
  }

  if (!rule.roles.includes(ctx.role)) {
    return {
      ok: false,
      code: "role_tidak_diizinkan",
      error: `Peran ${ctx.role} tidak diizinkan melakukan aksi ${AKSI_LABEL[ctx.aksi]} untuk booking ini.`,
    };
  }

  if (ctx.role === "sales" && !ctx.salesDealerTerkait) {
    return {
      ok: false,
      code: "role_tidak_diizinkan",
      error: "Sales hanya dapat mengubah booking untuk dealer sendiri.",
    };
  }

  if (ctx.role === "pembeli" && rule.pembeliHarusPemilik && !ctx.adalahPemilik) {
    return {
      ok: false,
      code: "role_tidak_diizinkan",
      error: "Anda hanya dapat mengubah booking milik sendiri.",
    };
  }

  return { ok: true, statusBaru: rule.ke };
}

/** Daftar aksi yang sah untuk UI (hanya tampilan; server tetap memvalidasi). */
export function availableActions(params: {
  status: BookingStatus;
  role: AppRole;
  adalahPemilik: boolean;
  salesDealerTerkait: boolean;
}): BookingAction[] {
  return BOOKING_ACTIONS.filter(
    (aksi) =>
      evaluateTransition({
        statusLama: params.status,
        aksi,
        role: params.role,
        adalahPemilik: params.adalahPemilik,
        salesDealerTerkait: params.salesDealerTerkait,
      }).ok,
  );
}
