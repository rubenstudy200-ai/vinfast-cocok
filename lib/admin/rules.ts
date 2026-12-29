import type { AppRole } from "@/lib/auth/roles";

/**
 * Aturan perubahan role pengguna oleh admin (PRD 4.2):
 * admin terakhir tidak boleh diturunkan menjadi role lain.
 */
export function bolehUbahRole(params: {
  roleLama: string;
  roleBaru: AppRole;
  /** Jumlah profil admin LAIN selain pengguna target. */
  jumlahAdminLain: number;
}): { ok: true } | { ok: false; error: string } {
  if (params.roleLama === "admin" && params.roleBaru !== "admin" && params.jumlahAdminLain < 1) {
    return {
      ok: false,
      error: "Admin terakhir tidak dapat diturunkan. Tambahkan admin lain terlebih dahulu.",
    };
  }
  return { ok: true };
}

/** Dealer wajib untuk role sales dan harus null untuk role lain (constraint DB). */
export function dealerUntukRole(
  role: AppRole,
  dealerId: string | null | undefined,
): { ok: true; dealerId: string | null } | { ok: false; error: string } {
  if (role === "sales") {
    if (!dealerId) {
      return { ok: false, error: "Sales wajib memiliki dealer." };
    }
    return { ok: true, dealerId };
  }
  return { ok: true, dealerId: null };
}
