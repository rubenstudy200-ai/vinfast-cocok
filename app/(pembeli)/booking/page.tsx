import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/placeholder-page";
import { requireRole } from "@/lib/auth/server";

export const metadata: Metadata = { title: "Booking Test Drive — VinFast Cocok" };

export default async function BookingPage() {
  await requireRole(["pembeli"]);
  return (
    <PlaceholderPage
      step="Halaman calon pembeli"
      title="Booking test drive"
      description="Pilih model, dealer (wajib), tanggal, dan slot test drive, lalu setujui persetujuan dihubungi sales."
    />
  );
}
