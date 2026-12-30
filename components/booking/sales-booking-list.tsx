"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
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
      <p className="rounded-2xl bg-white px-4 py-8 text-center text-sm text-zinc-500 shadow-[0_2px_10px_rgba(16,24,40,0.04)]">
        Tidak ada booking untuk filter ini.
      </p>
    );
  }

  function tombolAksi(b: SalesBookingRow): ReactNode {
    const actions = availableActions({
      status: b.status,
      role: "sales",
      adalahPemilik: false,
      salesDealerTerkait: true,
    });
    if (actions.length === 0) {
      return <span className="text-xs text-zinc-500">Status final</span>;
    }
    const busy = loadingId === b.id;
    return (
      <div className="flex flex-wrap gap-2">
        {actions.map((aksi) => (
          <button
            key={aksi}
            type="button"
            onClick={() => run(b.id, aksi)}
            disabled={busy}
            className={
              aksi === "batal"
                ? "inline-flex min-h-[44px] items-center justify-center rounded-xl border border-red-300 bg-white px-3 text-sm font-medium text-red-700 transition-colors hover:bg-red-50 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
                : "vf-btn vf-btn-primary !min-h-11 !px-3 !py-2 text-sm disabled:cursor-not-allowed"
            }
          >
            {busy && loadingAksi === aksi ? "Memproses…" : AKSI_LABEL[aksi]}
          </button>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {error ? (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      ) : null}

      {/* Mobile: kartu booking, tombol aksi tidak terpotong */}
      <ul className="space-y-2.5 md:hidden">
        {rows.map((b) => (
          <li key={b.id} className="rounded-2xl bg-white p-4 shadow-[0_2px_10px_rgba(16,24,40,0.04)]">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-semibold text-ink">{b.pembeliNama}</p>
                <p className="mt-0.5 break-words text-xs leading-5 text-zinc-500">
                  {[b.pembeliEmail, b.pembeliTelepon].filter(Boolean).join(" · ") ||
                    "Kontak belum tersedia"}
                </p>
              </div>
              <span
                className={`inline-block shrink-0 whitespace-nowrap rounded-md px-2 py-1 text-xs font-medium ${STATUS_BADGE_CLASS[b.status]}`}
              >
                {STATUS_LABEL[b.status]}
              </span>
            </div>

            <div className="mt-3 rounded-lg bg-zinc-50 p-3">
              <p className="text-sm font-medium text-ink">{b.modelNama}</p>
              <p className="mt-0.5 text-sm text-zinc-700">
                {formatTanggalPanjang(b.tanggal)}{" "}
                <span className="text-zinc-500">· {formatJamSlot(b.slot)} WIB</span>
              </p>
              {b.catatan?.trim() ? (
                <p className="mt-1 text-xs leading-5 text-zinc-600">{b.catatan}</p>
              ) : null}
            </div>

            <p className="mt-2 text-xs text-zinc-500">
              Diajukan {formatTanggalWaktu(b.created_at)} · consent tercatat
            </p>

            <div className="mt-3 border-t border-zinc-100 pt-3">{tombolAksi(b)}</div>
          </li>
        ))}
      </ul>

      {/* Desktop: tabel */}
      <div className="hidden overflow-x-auto rounded-2xl bg-white shadow-[0_2px_10px_rgba(16,24,40,0.04)] md:block">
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
            {rows.map((b) => (
              <tr key={b.id}>
                <td>
                  <p className="font-medium text-ink">{b.pembeliNama}</p>
                  <p className="mt-0.5 text-xs text-zinc-500">
                    {[b.pembeliEmail, b.pembeliTelepon].filter(Boolean).join(" · ") ||
                      "Kontak belum tersedia"}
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
                <td>{tombolAksi(b)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
