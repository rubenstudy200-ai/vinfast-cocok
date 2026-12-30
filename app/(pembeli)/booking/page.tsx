import type { Metadata } from "next";
import {
  BookingClient,
  type BookingDealerOption,
  type BookingModelOption,
} from "@/components/booking/booking-client";
import { GuestLoginGate } from "@/components/auth/guest-login-gate";
import { Reveal } from "@/components/ui/reveal";
import { getCurrentUser } from "@/lib/auth/server";
import { getCatalogDealers, getCatalogModels } from "@/lib/data/catalog";
import { modelImageSrc } from "@/lib/utils/images";

export const metadata: Metadata = { title: "Booking Test Drive — VinFast Cocok" };

export default async function BookingPage({
  searchParams,
}: {
  searchParams: Promise<{ model?: string }>;
}) {
  // Tamu tetap melihat halaman booking sebagai latar; pop-up login muncul di
  // atasnya. Role selain pembeli sudah diarahkan oleh layout.
  const current = await getCurrentUser();
  const guest = !current;
  const { model: modelParam } = await searchParams;

  const [modelsRaw, dealersRaw] = await Promise.all([
    getCatalogModels(),
    getCatalogDealers(),
  ]);

  const models: BookingModelOption[] = modelsRaw.map((m) => ({
    id: m.id,
    nama: m.nama,
    varian: m.varian ?? null,
    gambar_url: modelImageSrc({ slug: m.slug, gambar_url: m.gambar_url }),
  }));

  const dealers: BookingDealerOption[] = dealersRaw.map((d) => ({
    id: d.id,
    nama: d.nama,
    kota: d.kota,
    jam_buka: d.jam_buka,
    jam_tutup: d.jam_tutup,
  }));

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <Reveal className="space-y-6">
      <header className="text-center">
        <h1 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">
          Booking Test Drive
        </h1>
        <p className="mx-auto mt-2 max-w-2xl text-sm leading-6 text-zinc-600">
          Jadwalkan kunjungan test drive ke dealer pilihan Anda. Cek status booking di ikon
          inbox pada header.
        </p>
      </header>
      <BookingClient
        models={models}
        dealers={dealers}
        initialModelId={modelParam}
        initialNama={current?.profile.nama ?? ""}
        initialTelepon={current?.profile.telepon ?? ""}
      />
      </Reveal>
      {guest ? <GuestLoginGate /> : null}
    </div>
  );
}
