"use client";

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
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      ) : null}

      <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white">
        <table className="vf-table">
          <thead>
            <tr>
              <th>Pembeli</th>
              <th>Model &amp; jadwal</th>
              <th>Status</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((b) => {
              const actions = availableActions({
                status: b.status,
                role: "sales",
                adalahPemilik: false,
                salesDealerTerkait: true,
              });
              const busy = loadingId === b.id;
              return (
                <tr key={b.id}>
                  <td>
                    <p className="font-medium text-ink">{b.pembeliNama}</p>
                    <p className="mt-0.5 text-xs text-zinc-500">
                      {[b.pembeliEmail, b.pembeliTelepon].filter(Boolean).join(" · ") || "Kontak belum tersedia"}
                    </p>
                    <p className="mt-1 text-xs text-zinc-500">
                      Diajukan {formatTanggalWaktu(b.created_at)} · consent tercatat
                    </p>
                  </td>
                  <td>
                    <p className="font-medium text-ink">{b.modelNama}</p>
                    <p className="mt-0.5 text-xs text-zinc-500">
                      {formatTanggalPanjang(b.tanggal)} · {formatJamSlot(b.slot)} WIB
                    </p>
                    {b.catatan?.trim() ? (
                      <p className="mt-1 max-w-xs text-xs text-zinc-600">{b.catatan}</p>
                    ) : null}
                  </td>
                  <td>
                    <span
                      className={`inline-block whitespace-nowrap rounded-md px-2 py-1 text-xs font-medium ${STATUS_BADGE_CLASS[b.status]}`}
                    >
                      {STATUS_LABEL[b.status]}
                    </span>
                  </td>
                  <td>
                    {actions.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {actions.map((aksi) => (
                          <button
                            key={aksi}
                            type="button"
                            onClick={() => run(b.id, aksi)}
                            disabled={busy}
                            className={
                              aksi === "batal"
                                ? "inline-flex min-h-[44px] items-center rounded-xl border border-red-300 bg-white px-3 text-sm font-medium text-red-700 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
                                : "vf-btn vf-btn-primary !min-h-11 !px-3 !py-2 text-sm disabled:cursor-not-allowed"
                            }
                          >
                            {busy && loadingAksi === aksi ? "Memproses…" : AKSI_LABEL[aksi]}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <span className="text-xs text-zinc-500">Status final</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}