"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { SlotAvailability } from "@/lib/booking/time";
import { todayWib } from "@/lib/booking/time";
import { formatJamSlot, formatTanggalPanjang } from "@/lib/utils/format";

export type BookingModelOption = {
  id: string;
  nama: string;
  varian: string | null;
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
      className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
    >
      <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
        Buat booking test drive
      </h2>
      <p className="mt-1 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
        Pilih model, dealer, tanggal, dan slot yang tersedia. Kapasitas satu booking aktif per
        dealer, tanggal, dan slot. Semua waktu mengikuti WIB.
      </p>

      <form onSubmit={handleSubmit} className="mt-4 grid gap-4" noValidate>
        <div>
          <label htmlFor="nama" className="mb-1 block text-sm font-medium text-zinc-800 dark:text-zinc-200">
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

        <div>
          <label htmlFor="telepon" className="mb-1 block text-sm font-medium text-zinc-800 dark:text-zinc-200">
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

        <div>
          <label htmlFor="model" className="mb-1 block text-sm font-medium text-zinc-800 dark:text-zinc-200">
            Model <span className="text-red-600">*</span>
          </label>
          <select
            id="model"
            name="model_id"
            value={modelId}
            onChange={(e) => setModelId(e.target.value)}
            disabled={submitting}
            className={inputClass}
          >
            {models.map((m) => (
              <option key={m.id} value={m.id}>
                {namaLengkap(m)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="dealer" className="mb-1 block text-sm font-medium text-zinc-800 dark:text-zinc-200">
            Dealer <span className="text-red-600">*</span>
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
            disabled={submitting}
            className={inputClass}
          >
            <option value="">— Pilih dealer —</option>
            {dealers.map((d) => (
              <option key={d.id} value={d.id}>
                {d.nama} · {d.kota} ({formatJamSlot(d.jam_buka)}–{formatJamSlot(d.jam_tutup)})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="tanggal" className="mb-1 block text-sm font-medium text-zinc-800 dark:text-zinc-200">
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
          <p className="mt-1 text-xs text-zinc-500">
            Mulai hari ini ({formatTanggalPanjang(today)}, WIB).
          </p>
        </div>

        <div>
          <label htmlFor="slot" className="mb-1 block text-sm font-medium text-zinc-800 dark:text-zinc-200">
            Slot jam (60 menit) <span className="text-red-600">*</span>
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
                    : "— Pilih slot —"}
            </option>
            {slots.map((s) => (
              <option key={s.slot} value={s.slot} disabled={!s.tersedia}>
                {s.slot}
                {s.alasan === "terisi" ? " (sudah terisi)" : s.alasan === "lewat" ? " (sudah lewat)" : ""}
              </option>
            ))}
          </select>
          <p id="slot-hint" className="mt-1 text-xs text-zinc-500">
            {selectedDealer
              ? `Jam operasional dealer ${formatJamSlot(selectedDealer.jam_buka)}–${formatJamSlot(selectedDealer.jam_tutup)} WIB.`
              : "Pilih dealer untuk melihat jadwal dan slot yang tersedia."}
          </p>
        </div>

        <div>
          <label htmlFor="catatan" className="mb-1 block text-sm font-medium text-zinc-800 dark:text-zinc-200">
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
          <label className="flex items-start gap-2.5 text-sm leading-6 text-zinc-700 dark:text-zinc-300">
            <input
              type="checkbox"
              name="consent"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              disabled={submitting}
              className="mt-1 h-4 w-4 shrink-0 rounded border-zinc-300 text-emerald-700 focus:ring-emerald-600 dark:border-zinc-600"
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

        {slotError ? (
          <p
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300"
          >
            {slotError}
          </p>
        ) : null}

        {dealerId && !slotLoading && !slotError && slots.length > 0 && !hasAvailableSlot ? (
          <p
            role="status"
            className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-300"
          >
            Tidak ada slot tersedia pada tanggal ini untuk dealer tersebut. Silakan pilih tanggal
            atau dealer lain.
          </p>
        ) : null}

        {error ? (
          <p
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300"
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
              className="mt-2 inline-block font-semibold underline underline-offset-2 hover:text-emerald-700 dark:hover:text-emerald-200"
            >
              Lihat detail booking
            </Link>
          </div>
        ) : null}

        <div>
          <button
            type="submit"
            disabled={submitting}
            className="vf-btn vf-btn-primary w-full disabled:cursor-not-allowed sm:w-auto"
          >
            {submitting ? "Mengajukan booking…" : "Ajukan booking test drive"}
          </button>
        </div>
      </form>
    </section>
  );
}
