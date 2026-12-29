"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  AKSI_LABEL,
  STATUS_BADGE_CLASS,
  STATUS_LABEL,
  availableActions,
  type BookingAction,
  type BookingStatus,
} from "@/lib/booking/status";
import { formatJamSlot, formatTanggalPanjang, formatTanggalWaktu } from "@/lib/utils/format";

export type SalesBookingRow = {
  id: string;
  tanggal: string;
  slot: string;
  status: BookingStatus;
  catatan: string | null;
  created_at: string;
  pembeliNama: string;
  pembeliEmail: string | null;
  pembeliTelepon: string | null;
  modelNama: string;
};

export function SalesBookingList({ rows }: { rows: SalesBookingRow[] }) {
  const router = useRouter();
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [loadingAksi, setLoadingAksi] = useState<BookingAction | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(bookingId: string, aksi: BookingAction) {
    const konfirmasi =
      aksi === "batal"
        ? "Yakin ingin membatalkan booking ini?"
        : aksi === "selesaikan"
          ? "Tandai booking ini selesai?"
          : "Konfirmasi booking test drive ini?";
    if (!window.confirm(konfirmasi)) return;
    setError(null);
    setLoadingId(bookingId);
    setLoadingAksi(aksi);
    try {
      const res = await fetch(`/api/bookings/${bookingId}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ aksi }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Gagal mengubah status booking.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengubah status booking.");
    } finally {
      setLoadingId(null);
      setLoadingAksi(null);
    }
  }

  if (rows.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-zinc-300 bg-white px-4 py-8 text-center text-sm text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900">
        Tidak ada booking untuk filter ini.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {error ? (
        <p
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300"
        >
          {error}
        </p>
      ) : null}

      <ul className="space-y-3">
        {rows.map((b) => {
          const actions = availableActions({
            status: b.status,
            role: "sales",
            adalahPemilik: false,
            salesDealerTerkait: true,
          });
          const busy = loadingId === b.id;
          return (
            <li
              key={b.id}
              className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-zinc-900 dark:text-zinc-100">{b.modelNama}</p>
                  <p className="mt-0.5 text-sm text-zinc-600 dark:text-zinc-400">
                    {b.pembeliNama}
                    {b.pembeliEmail ? ` · ${b.pembeliEmail}` : ""}
                    {b.pembeliTelepon ? ` · ${b.pembeliTelepon}` : ""}
                  </p>
                  <p className="mt-1 text-sm text-zinc-700 dark:text-zinc-300">
                    {formatTanggalPanjang(b.tanggal)} · pukul {formatJamSlot(b.slot)} WIB
                  </p>
                  {b.catatan?.trim() ? (
                    <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
                      Catatan: {b.catatan}
                    </p>
                  ) : null}
                  <p className="mt-1 text-[11px] text-zinc-500">
                    Diajukan {formatTanggalWaktu(b.created_at)} · consent follow-up tercatat
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_BADGE_CLASS[b.status]}`}
                >
                  {STATUS_LABEL[b.status]}
                </span>
              </div>

              {actions.length > 0 ? (
                <div className="mt-3 flex flex-wrap gap-2 border-t border-zinc-100 pt-3 dark:border-zinc-800">
                  {actions.map((aksi) => (
                    <button
                      key={aksi}
                      type="button"
                      onClick={() => run(b.id, aksi)}
                      disabled={busy}
                      className={
                        aksi === "batal"
                          ? "rounded-lg border border-red-300 px-3 py-1.5 text-sm font-semibold text-red-700 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-red-900 dark:text-red-300 dark:hover:bg-red-950"
                          : "rounded-lg bg-emerald-700 px-3 py-1.5 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
                      }
                    >
                      {busy && loadingAksi === aksi ? "Memproses…" : AKSI_LABEL[aksi]}
                    </button>
                  ))}
                </div>
              ) : (
                <p className="mt-3 border-t border-zinc-100 pt-3 text-xs text-zinc-500 dark:border-zinc-800">
                  Status {STATUS_LABEL[b.status]} bersifat final.{" "}
                  <Link
                    href="/notifikasi"
                    className="underline underline-offset-2 hover:text-emerald-700 dark:hover:text-emerald-400"
                  >
                    Lihat notifikasi
                  </Link>
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
