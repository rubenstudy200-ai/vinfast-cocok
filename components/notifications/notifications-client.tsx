"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { NOTIFICATIONS_CHANGED_EVENT } from "@/lib/notifications-event";
import { formatTanggalWaktu } from "@/lib/utils/format";

export type NotificationItem = {
  id: string;
  tipe: string;
  judul: string;
  isi: string;
  link: string | null;
  dibaca: boolean;
  created_at: string;
};

const TIPE_LABEL: Record<string, string> = {
  booking_baru: "Booking baru",
  status_booking: "Status booking",
  permintaan_sales: "Permintaan sales",
};

function announceChange() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED_EVENT));
  }
}

/**
 * Daftar notifikasi + polling ringan 30 detik (PRD 4.2). Menandai dibaca
 * memanggil API lalu memberi tahu badge navigasi lewat event.
 */
export function NotificationsClient({ initialItems }: { initialItems: NotificationItem[] }) {
  const [items, setItems] = useState<NotificationItem[]>(initialItems);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastSynced, setLastSynced] = useState<Date | null>(null);

  const refresh = useCallback(async (signal?: AbortSignal) => {
    try {
      const res = await fetch("/api/notifications?limit=50", { signal, cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json().catch(() => ({}))) as { items?: NotificationItem[] };
      if (Array.isArray(data.items)) {
        setItems(data.items);
        setLastSynced(new Date());
        announceChange();
      }
    } catch {
      // Polling gagal sesaat tidak perlu mengganggu UI; coba lagi 30 dtk.
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setInterval(() => {
      void refresh(controller.signal);
    }, 30_000);
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh(controller.signal);
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh]);

  async function markRead(id: string) {
    setError(null);
    setBusyId(id);
    try {
      const res = await fetch(`/api/notifications/${id}/read`, { method: "POST" });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Gagal menandai notifikasi.");
      setItems((prev) => prev.map((n) => (n.id === id ? { ...n, dibaca: true } : n)));
      announceChange();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menandai notifikasi.");
    } finally {
      setBusyId(null);
    }
  }

  async function markAllRead() {
    setError(null);
    setMarkingAll(true);
    try {
      const res = await fetch("/api/notifications/read-all", { method: "POST" });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Gagal menandai semua notifikasi.");
      setItems((prev) => prev.map((n) => ({ ...n, dibaca: true })));
      announceChange();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menandai semua notifikasi.");
    } finally {
      setMarkingAll(false);
    }
  }

  const unread = items.filter((n) => !n.dibaca).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-zinc-600 dark:text-zinc-400" role="status">
          {unread > 0 ? `${unread} notifikasi belum dibaca` : "Semua notifikasi sudah dibaca"}
          <span className="text-xs text-zinc-500">
            {" "}
            · diperbarui otomatis tiap 30 detik
            {lastSynced ? ` · sinkron ${formatTanggalWaktu(lastSynced.toISOString())}` : ""}
          </span>
        </p>
        <button
          type="button"
          onClick={markAllRead}
          disabled={unread === 0 || markingAll || busyId !== null}
          className="rounded-lg border border-emerald-600 px-3 py-1.5 text-sm font-semibold text-emerald-700 transition hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-emerald-500 dark:text-emerald-400 dark:hover:bg-emerald-950"
        >
          {markingAll ? "Memproses…" : "Tandai semua dibaca"}
        </button>
      </div>

      {error ? (
        <p
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300"
        >
          {error}
        </p>
      ) : null}

      {items.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-zinc-300 bg-white px-4 py-8 text-center text-sm text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900">
          Belum ada notifikasi. Notifikasi booking dan permintaan sales akan muncul di sini.
        </p>
      ) : (
        <ul className="space-y-2.5">
          {items.map((n) => (
            <li
              key={n.id}
              className={
                n.dibaca
                  ? "rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"
                  : "rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 dark:border-emerald-900 dark:bg-emerald-950/40"
              }
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                      {TIPE_LABEL[n.tipe] ?? n.tipe}
                    </span>
                    {!n.dibaca ? (
                      <span className="rounded-full bg-emerald-700 px-2 py-0.5 text-[11px] font-semibold text-white">
                        Baru
                      </span>
                    ) : null}
                    <span className="text-[11px] text-zinc-500">
                      {formatTanggalWaktu(n.created_at)}
                    </span>
                  </div>
                  <p className="mt-1.5 font-semibold text-zinc-900 dark:text-zinc-100">{n.judul}</p>
                  <p className="mt-0.5 text-sm leading-6 text-zinc-700 dark:text-zinc-300">{n.isi}</p>
                  {n.link ? (
                    <Link
                      href={n.link}
                      className="mt-1.5 inline-block text-sm font-semibold text-emerald-700 underline underline-offset-2 hover:text-emerald-800 dark:text-emerald-400 dark:hover:text-emerald-300"
                    >
                      Buka halaman terkait
                    </Link>
                  ) : null}
                </div>
                {!n.dibaca ? (
                  <button
                    type="button"
                    onClick={() => markRead(n.id)}
                    disabled={busyId === n.id}
                    className="shrink-0 rounded-lg border border-zinc-300 px-2.5 py-1 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                  >
                    {busyId === n.id ? "Memproses…" : "Tandai dibaca"}
                  </button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
