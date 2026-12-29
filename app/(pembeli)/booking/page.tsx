import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth/server";

/** Semua fitur pembeli ada di satu halaman dashboard; rute lama diarahkan ke section. */
export default async function BookingPage({
  searchParams,
}: {
  searchParams: Promise<{ model?: string }>;
}) {
  await requireRole(["pembeli"]);
  const { model } = await searchParams;
  redirect(
    model
      ? `/?model=${encodeURIComponent(model)}#booking`
      : "/#booking",
  );
}
