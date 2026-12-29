import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth/server";

/** Semua fitur pembeli ada di satu halaman dashboard; rute lama diarahkan ke section. */
export default async function ProfilPage() {
  await requireRole(["pembeli"]);
  redirect("/#profil");
}
