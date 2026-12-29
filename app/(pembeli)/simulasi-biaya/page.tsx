import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth/server";

/** Semua fitur pembeli ada di satu halaman dashboard; rute lama diarahkan ke section. */
export default async function SimulasiBiayaPage() {
  await requireRole(["pembeli"]);
  redirect("/#simulasi-biaya");
}
