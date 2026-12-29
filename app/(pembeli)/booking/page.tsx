import type { Metadata } from "next";
import {
  BookingClient,
  type BookingDealerOption,
  type BookingModelOption,
} from "@/components/booking/booking-client";
import { requireRole } from "@/lib/auth/server";
import { createClient } from "@/lib/supabase/server";
import { modelImageSrc } from "@/lib/utils/images";

export const metadata: Metadata = { title: "Booking Test Drive — VinFast Cocok" };

export default async function BookingPage({
  searchParams,
}: {
  searchParams: Promise<{ model?: string }>;
}) {
  const current = await requireRole(["pembeli"]);
  const { model: modelParam } = await searchParams;
  const supabase = await createClient();

  const [modelsRes, dealersRes] = await Promise.all([
    supabase
      .from("car_models")
      .select("id, slug, nama, varian, gambar_url")
      .eq("aktif", true)
      .order("nama", { ascending: true })
      .order("varian", { ascending: true }),
    supabase
      .from("dealers")
      .select("id, nama, kota, jam_buka, jam_tutup")
      .eq("aktif", true)
      .order("nama"),
  ]);

  if (modelsRes.error) console.error("[booking] model:", modelsRes.error.message);
  if (dealersRes.error) console.error("[booking] dealer:", dealersRes.error.message);

  const models: BookingModelOption[] = (
    (modelsRes.data ?? []) as unknown as Array<{
      id: string;
      slug: string;
      nama: string;
      varian: string | null;
      gambar_url: string | null;
    }>
  ).map((m) => ({
    id: m.id,
    nama: m.nama,
    varian: m.varian ?? null,
    gambar_url: modelImageSrc({ slug: m.slug, gambar_url: m.gambar_url }),
  }));

  const dealers: BookingDealerOption[] = (
    (dealersRes.data ?? []) as unknown as Array<{
      id: string;
      nama: string;
      kota: string;
      jam_buka: string;
      jam_tutup: string;
    }>
  ).map((d) => ({
    id: d.id,
    nama: d.nama,
    kota: d.kota,
    jam_buka: String(d.jam_buka),
    jam_tutup: String(d.jam_tutup),
  }));

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <header>
        <h1 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">
          Booking Test Drive
        </h1>
        <p className="mt-2 text-sm leading-6 text-zinc-600">
          Jadwalkan kunjungan test drive ke dealer pilihan Anda. Cek status booking di ikon
          inbox pada header.
        </p>
      </header>
      <BookingClient
        models={models}
        dealers={dealers}
        initialModelId={modelParam}
        initialNama={current.profile.nama}
        initialTelepon={current.profile.telepon}
      />
    </div>
  );
}
