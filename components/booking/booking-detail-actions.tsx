"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AKSI_LABEL, type BookingAction } from "@/lib/booking/status";

/** Tombol aksi status booking (pembeli: hanya batal) — server tetap memvalidasi. */
export function BookingDetailActions({
  bookingId,
  actions,
}: {
  bookingId: string;
  actions: BookingAction[];
}) {
  const router = useRouter();
  const [loading, setLoading] = useState<BookingAction | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (actions.length === 0) return null;

  async function run(aksi: BookingAction) {
    if (aksi === "batal" && !window.confirm("Yakin ingin membatalkan booking test drive ini?")) {
      return;
    }
    setError(null);
    setLoading(aksi);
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
      setLoading(null);
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {actions.map((aksi) => (
          <button
            key={aksi}
            type="button"
            onClick={() => run(aksi)}
            disabled={loading !== null}
            className={
              aksi === "batal"
                ? "rounded-lg border border-red-300 px-3.5 py-2 text-sm font-semibold text-red-700 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-red-900 dark:text-red-300 dark:hover:bg-red-950"
                : "rounded-lg bg-emerald-700 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
            }
          >
            {loading === aksi ? "Memproses…" : AKSI_LABEL[aksi]}
          </button>
        ))}
      </div>
      {error ? (
        <p
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}
