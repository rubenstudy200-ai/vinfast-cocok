"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ModelImage } from "@/components/media/model-image";
import type { SlotAvailability } from "@/lib/booking/time";
import { todayWib } from "@/lib/booking/time";
import { formatJamSlot, formatTanggalPanjang } from "@/lib/utils/format";

export type BookingModelOption = {
  id: string;
  nama: string;
  varian: string | null;
  gambar_url?: string | null;
};

export type BookingDealerOption = {
  id: string;
  nama: string;
  kota: string;
  jam_buka: string;
  jam_tutup: string;
};

export type SlotResponse = {
  dealer: {
    id: string;
    nama: string;
    kota: string;
    jam_buka: string;
    jam_tutup: string;
  };
  tanggal: string;
  slots: SlotAvailability[];
};

const inputClass = "vf-input";

function namaLengkap(m: { nama: string; varian: string | null }): string {
  return m.varian ? `${m.nama} ${m.varian}` : m.nama;
}

export function BookingClient({
  models,
  dealers,
  initialModelId,
  initialNama = "",
  initialTelepon = null,
}: {
  models: BookingModelOption[];
  dealers: BookingDealerOption[];
  initialModelId?: string;
  initialNama?: string;
  initialTelepon?: string | null;
}) {
  const router = useRouter();
  const [today] = useState(() => todayWib());
  const [nama, setNama] = useState(initialNama);
  const [telepon, setTelepon] = useState(initialTelepon ?? "");
  const [modelId, setModelId] = useState(
    initialModelId && models.some((m) => m.id === initialModelId)
      ? initialModelId
      : (models[0]?.id ?? ""),
  );
  const [kota, setKota] = useState("");
  const [dealerId, setDealerId] = useState("");
  const [tanggal, setTanggal] = useState(today);
  const [slot, setSlot] = useState("");
  const [catatan, setCatatan] = useState("");
  const [consent, setConsent] = useState(false);

  const [slots, setSlots] = useState<SlotAvailability[]>([]);
  const [slotLoading, setSlotLoading] = useState(false);
  const [slotError, setSlotError] = useState<string | null>(null);
  const slotRequestSeq = useRef(0);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<{ id: string; tanggal: string; slot: string } | null>(
    null,
  );

  // Batalkan respons slot yang masih berjalan saat komponen dilepas.
  useEffect(() => {
    return () => {
      slotRequestSeq.current += 1;
    };
  }, []);

  async function loadSlots(dId: string, tgl: string) {
    const seq = ++slotRequestSeq.current;
    if (!dId || !tgl) {
      setSlots([]);
      setSlot("");
      setSlotError(null);
      setSlotLoading(false);
      return;
    }
    setSlotLoading(true);
    setSlotError(null);
    try {
      const params = new URLSearchParams({ dealerId: dId, tanggal: tgl });
      const res = await fetch(`/api/bookings/slots?${params.toString()}`, { cache: "no-store" });
      const data = (await res.json().catch(() => ({}))) as Partial<SlotResponse> & {
        error?: string;
      };
      if (seq !== slotRequestSeq.current) return;
      if (!res.ok) throw new Error(data.error ?? "Gagal memuat slot.");
      const list = data.slots ?? [];
      setSlots(list);
      setSlot((prev) => (list.some((s) => s.slot === prev && s.tersedia) ? prev : ""));
    } catch (err: unknown) {
      if (seq !== slotRequestSeq.current) return;
      setSlots([]);
      setSlot("");
      setSlotError(err instanceof Error ? err.message : "Gagal memuat slot.");
    } finally {
      if (seq === slotRequestSeq.current) setSlotLoading(false);
    }
  }

  const selectedDealer = dealers.find((d) => d.id === dealerId) ?? null;
  const hasAvailableSlot = slots.some((s) => s.tersedia);
  const daftarKota = useMemo(
    () => [...new Set(dealers.map((d) => d.kota))].sort((a, b) => a.localeCompare(b, "id")),
    [dealers],
  );
  const dealerTersaring = useMemo(
    () => (kota ? dealers.filter((d) => d.kota === kota) : dealers),
    [dealers, kota],
  );

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    if (nama.trim().length < 2) {
      setError("Nama lengkap minimal 2 karakter.");
      return;
    }
    if (telepon.trim() && !/^[0-9+\-\s()]{1,20}$/.test(telepon.trim())) {
      setError("Nomor telepon hanya boleh berisi angka, spasi, +, -, tanda kurung (maks 20 karakter).");
      return;
    }
    if (!modelId) {
      setError("Pilih model terlebih dahulu.");
      return;
    }
    if (!dealerId) {
      setError("Dealer wajib dipilih.");
      return;
    }
    if (!tanggal) {
      setError("Tanggal wajib diisi.");
      return;
    }
    if (!slot) {
      setError("Slot jam wajib dipilih.");
      return;
    }
    if (!consent) {
      setError("Centang persetujuan dihubungi sales terlebih dahulu.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model_id: modelId,
          dealer_id: dealerId,
          tanggal,
          slot,
          nama: nama.trim(),
          telepon: telepon.trim() ? telepon.trim() : null,
          catatan: catatan.trim() ? catatan.trim() : null,
          consent: true,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        booking?: { id: string; tanggal: string; slot: string };
      };
      if (!res.ok || !data.booking) {
        throw new Error(data.error ?? "Gagal membuat booking.");
      }
      setSuccess(data.booking);
      setSlot("");
      setCatatan("");
      setConsent(false);
      router.refresh();
      // Muat ulang ketersediaan slot agar slot yang baru dipesan tampak terisi.
      void loadSlots(dealerId, tanggal);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal membuat booking.");
    } finally {
      setSubmitting(false);
    }
  }

  const modelTerpilih = models.find((m) => m.id === modelId) ?? null;

  if (models.length === 0 || dealers.length === 0) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm leading-6 text-amber-800 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-300">
        {models.length === 0
          ? "Belum ada model aktif yang dapat dibooking saat ini."
          : "Belum ada dealer aktif yang dapat dipilih saat ini."}
      </div>
    );
  }

  return (
    <section
      id="form-booking"
      className="overflow-hidden rounded-2xl border border-zinc-200 bg-white"
    >
      <div className="border-b border-zinc-100 px-5 py-8 text-center sm:px-10 sm:py-10">
        <h2 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">
          Jadwalkan Test Drive
        </h2>
        <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-zinc-600 sm:text-base">
          Temukan model VinFast pilihanmu dan pilih jadwal kunjungan ke dealer.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="grid gap-8 px-5 py-7 sm:px-10 sm:py-9" noValidate>
        {/* Informasi Pelanggan */}
        <div>
          <h3 className="text-lg font-semibold tracking-tight text-ink">Informasi Pelanggan</h3>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <div className="vf-field">
              <label htmlFor="nama" className="vf-field-label">
                Nama lengkap <span className="text-red-600">*</span>
              </label>
              <input
                id="nama"
                name="nama"
                type="text"
                autoComplete="name"
                required
                minLength={2}
                maxLength={80}
                value={nama}
                onChange={(e) => setNama(e.target.value)}
                disabled={submitting}
                placeholder="Nama Anda"
                className={inputClass}
              />
            </div>
            <div className="vf-field">
              <label htmlFor="telepon" className="vf-field-label">
                Nomor telepon <span className="font-normal text-zinc-500">(opsional)</span>
              </label>
              <input
                id="telepon"
                name="telepon"
                type="tel"
                autoComplete="tel"
                maxLength={20}
                value={telepon}
                onChange={(e) => setTelepon(e.target.value)}
                disabled={submitting}
                placeholder="08xx-xxxx-xxxx"
                className={inputClass}
              />
            </div>
          </div>
        </div>

        {/* Pilihan model dengan gambar */}
        <div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-lg font-semibold tracking-tight text-ink">
              Pilih Model <span className="text-red-600">*</span>
            </h3>
            {modelTerpilih ? (
              <p className="text-sm text-zinc-600">
                Dipilih:{" "}
                <span className="font-semibold text-ink">{namaLengkap(modelTerpilih)}</span>
              </p>
            ) : null}
          </div>
          <div
            role="radiogroup"
            aria-label="Pilih model test drive"
            className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5"
          >
            {models.map((m) => {
              const aktif = m.id === modelId;
              return (
                <button
                  key={m.id}
                  type="button"
                  role="radio"
                  aria-checked={aktif}
                  onClick={() => {
                    setModelId(m.id);
                    setSuccess(null);
                  }}
                  disabled={submitting}
                  className={`group relative flex flex-col overflow-hidden rounded-xl border bg-white text-left shadow-sm transition duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${
                    aktif
                      ? "border-[#1d4ed8] ring-2 ring-[#1d4ed8]/25"
                      : "border-zinc-200 hover:-translate-y-0.5 hover:border-zinc-300 hover:shadow-md"
                  }`}
                >
                  <span className="flex h-28 items-center justify-center px-3 pt-3 sm:h-32">
                    <ModelImage
                      src={m.gambar_url}
                      alt={namaLengkap(m)}
                      className="h-full w-full object-contain"
                      fallbackLabel="Foto belum tersedia"
                    />
                  </span>
                  <span className="px-3 pb-3 pt-1 text-sm font-semibold tracking-tight text-ink">
                    {namaLengkap(m)}
                  </span>
                  {aktif ? (
                    <span
                      aria-hidden="true"
                      className="absolute right-2 top-2 inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#1d4ed8] text-[11px] font-bold text-white"
                    >
                      ✓
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

        {/* Lokasi Test Drive */}
        <div>
          <h3 className="text-lg font-semibold tracking-tight text-ink">Lokasi Test Drive</h3>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <div className="vf-field">
              <label htmlFor="kota" className="vf-field-label">
                Kota <span className="text-red-600">*</span>
              </label>
              <select
                id="kota"
                name="kota"
                value={kota}
                onChange={(e) => {
                  const next = e.target.value;
                  setKota(next);
                  setSuccess(null);
                  const dealerSama = dealers.find((d) => d.id === dealerId);
                  if (!next || !dealerSama || dealerSama.kota !== next) {
                    setDealerId("");
                    void loadSlots("", tanggal);
                  }
                }}
                disabled={submitting}
                className={inputClass}
              >
                <option value="">— Pilih kota —</option>
                {daftarKota.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </div>
            <div className="vf-field">
              <label htmlFor="dealer" className="vf-field-label">
                Pilih dealer <span className="text-red-600">*</span>
              </label>
              <select
                id="dealer"
                name="dealer_id"
                value={dealerId}
                onChange={(e) => {
                  const next = e.target.value;
                  setDealerId(next);
                  setSuccess(null);
                  void loadSlots(next, tanggal);
                }}
                disabled={submitting || !kota}
                className={inputClass}
              >
                <option value="">{kota ? "— Pilih dealer —" : "Pilih kota dulu"}</option>
                {dealerTersaring.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.nama} ({formatJamSlot(d.jam_buka)}–{formatJamSlot(d.jam_tutup)})
                  </option>
                ))}
              </select>
            </div>
          </div>
          <p className="mt-2 text-xs text-zinc-500">
            {selectedDealer
              ? `${selectedDealer.nama} · ${selectedDealer.kota}. Daftar dealer berlabel simulasi untuk demo.`
              : "Pilih kota lalu dealer untuk melihat jadwal dan slot yang tersedia."}
          </p>
        </div>

        {/* Waktu Pilihan */}
        <div>
          <h3 className="text-lg font-semibold tracking-tight text-ink">Waktu Pilihan</h3>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <div className="vf-field">
              <label htmlFor="tanggal" className="vf-field-label">
                Tanggal <span className="text-red-600">*</span>
              </label>
              <input
                id="tanggal"
                name="tanggal"
                type="date"
                min={today}
                value={tanggal}
                onChange={(e) => {
                  const next = e.target.value;
                  setTanggal(next);
                  setSuccess(null);
                  void loadSlots(dealerId, next);
                }}
                disabled={submitting}
                className={inputClass}
              />
            </div>
            <div className="vf-field">
              <label htmlFor="slot" className="vf-field-label">
                Waktu (60 menit) <span className="text-red-600">*</span>
              </label>
              <select
                id="slot"
                name="slot"
                value={slot}
                onChange={(e) => setSlot(e.target.value)}
                disabled={submitting || slotLoading || !dealerId || slots.length === 0}
                className={inputClass}
                aria-describedby="slot-hint"
              >
                <option value="">
                  {!dealerId
                    ? "Pilih dealer dulu"
                    : slotLoading
                      ? "Memuat slot…"
                      : slots.length === 0
                        ? "Tidak ada slot"
                        : "— Pilih waktu —"}
                </option>
                {slots.map((s) => (
                  <option key={s.slot} value={s.slot} disabled={!s.tersedia}>
                    {s.slot}
                    {s.alasan === "terisi"
                      ? " (sudah terisi)"
                      : s.alasan === "lewat"
                        ? " (sudah lewat)"
                        : ""}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <p id="slot-hint" className="mt-2 text-xs text-zinc-500">
            Mulai hari ini ({formatTanggalPanjang(today)}, WIB).
            {selectedDealer
              ? ` Jam operasional dealer ${formatJamSlot(selectedDealer.jam_buka)}–${formatJamSlot(selectedDealer.jam_tutup)} WIB.`
              : ""}
          </p>
        </div>

        {/* Catatan & persetujuan */}
        <div className="grid gap-4">
          <div className="vf-field">
            <label htmlFor="catatan" className="vf-field-label">
              Catatan <span className="font-normal text-zinc-500">(opsional, maks 500 karakter)</span>
            </label>
            <textarea
              id="catatan"
              name="catatan"
              rows={3}
              maxLength={500}
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              disabled={submitting}
              placeholder="Contoh: ingin mencoba varian tertentu atau membawa anggota keluarga."
              className={inputClass}
            />
          </div>

          <div>
            <label className="flex items-start gap-2.5 text-sm leading-6 text-zinc-700">
              <input
                type="checkbox"
                name="consent"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                disabled={submitting}
                className="mt-1 h-4 w-4 shrink-0 rounded border-zinc-300 text-[#1d4ed8] focus:ring-[#1d4ed8]"
              />
              <span>
                Saya setuju dihubungi sales terkait booking test drive ini.{" "}
                <span className="text-red-600">*</span>
              </span>
            </label>
            <p className="mt-1 pl-6 text-xs leading-5 text-zinc-500">
              Persetujuan ini wajib dan dicatat server sebagai bukti consent follow-up. Tanpa
              persetujuan, booking tidak dapat dibuat.
            </p>
          </div>
        </div>

        {slotError ? (
          <p
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            {slotError}
          </p>
        ) : null}

        {dealerId && !slotLoading && !slotError && slots.length > 0 && !hasAvailableSlot ? (
          <p
            role="status"
            className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800"
          >
            Tidak ada slot tersedia pada tanggal ini untuk dealer tersebut. Silakan pilih tanggal
            atau dealer lain.
          </p>
        ) : null}

        {error ? (
          <p
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            {error}
          </p>
        ) : null}

        {success ? (
          <div
            role="status"
            className="rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800"
          >
            <p className="font-semibold">Booking berhasil diajukan.</p>
            <p className="mt-1">
              {formatTanggalPanjang(success.tanggal)} pukul {formatJamSlot(success.slot)} WIB —
              status <strong>Diajukan</strong>, menunggu konfirmasi dealer.
            </p>
            <Link
              href={`/booking/${success.id}`}
              className="mt-2 inline-block font-semibold underline underline-offset-2 hover:text-emerald-700"
            >
              Lihat detail booking
            </Link>
          </div>
        ) : null}

        <div className="flex justify-center">
          <button
            type="submit"
            disabled={submitting}
            className="vf-btn vf-btn-primary w-full disabled:cursor-not-allowed sm:w-auto sm:min-w-64"
          >
            {submitting ? "Mengajukan booking…" : "Ajukan booking test drive"}
          </button>
        </div>
      </form>
    </section>
  );
}
