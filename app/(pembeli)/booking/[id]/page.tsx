import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/placeholder-page";
import { requireRole } from "@/lib/auth/server";

export const metadata: Metadata = { title: "Detail Booking — VinFast Cocok" };

export default async function BookingDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireRole(["pembeli"]);
  const { id } = await params;

  return (
    <PlaceholderPage
      step="Halaman calon pembeli"
      title="Status booking"
      description={`Detail dan riwayat status booking Anda dengan ID ${id} akan tampil di sini.`}
    />
  );
}
