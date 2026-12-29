import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/placeholder-page";
import { requireRole } from "@/lib/auth/server";

export const metadata: Metadata = { title: "Booking Dealer — Sales VinFast Cocok" };

export default async function SalesBookingPage() {
  await requireRole(["sales"]);
  return (
    <PlaceholderPage
      step="Halaman sales dealer"
      title="Booking test drive dealer"
      description="Kelola booking test drive untuk dealer Anda: konfirmasi, tandai selesai, atau batalkan sesuai aturan transisi status."
    />
  );
}
