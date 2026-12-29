import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth/server";

/** Halaman profil pembeli dihapus; nama & nomor telepon diisi lewat form booking. */
export default async function ProfilPage() {
  await requireRole(["pembeli"]);
  redirect("/#booking");
}
