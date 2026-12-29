"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  NotificationsClient,
  type NotificationItem,
} from "@/components/notifications/notifications-client";
import { INBOX_OPEN_EVENT } from "@/lib/inbox-event";
import {
  STATUS_BADGE_CLASS,
  STATUS_LABEL,
  isBookingStatus,
} from "@/lib/booking/status";
import { formatJamSlot, formatTanggalPanjang } from "@/lib/utils/format";

export type InboxBooking = {
  id: string;
  model: string;
  dealer: string;
  tanggal: string;
  slot: string;
  status: string;
};

type Tab = "notifikasi" | "booking";

/**
 * Inbox pembeli: menggabungkan Notifikasi dan Booking saya dalam satu panel
 * yang dibuka dari ikon inbox di header (atau dari hash #inbox / ?inbox=1).
 */
export function FloatingInbox({
  initialNotifications,
  bookings,
  initialOpen = false,
}: {
  initialNotifications: NotificationItem[];
  bookings: InboxBooking[];
  initialOpen?: boolean;
}) {
  const [open, setOpen] = useState(initialOpen);
  const [tab, setTab] = useState<Tab>("notifikasi");

  useEffect(() => {
    const buka = (e: Event) => {
      e.preventDefault();
      setOpen(true);
    };
    const cekHash = () => {
      if (window.location.hash === "#inbox") setOpen(true);
    };
    window.addEventListener(INBOX_OPEN_EVENT, buka);
    window.addEventListener("hashchange", cekHash);
    return () => {
      window.removeEventListener(INBOX_OPEN_EVENT, buka);
      window.removeEventListener("hashchange", cekHash);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <>
      {open ? (
        <div
          className="fixed inset-0 z-[80] flex justify-end bg-black/40"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Inbox"
            className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl"
          >
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-zinc-200 px-4 py-3">
              <div className="min-w-0">
                <p className="text-base font-semibold tracking-tight text-ink">Inbox</p>
                <p className="text-xs text-zinc-500">Notifikasi dan booking test drive Anda.</p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Tutup inbox"
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-zinc-200 text-zinc-600 transition-colors hover:bg-zinc-50"
              >
                <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="h-5 w-5">
                  <path
                    d="M6 6l12 12M18 6 6 18"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
            </div>

            <div
              role="tablist"
              aria-label="Isi inbox"
              className="flex shrink-0 gap-1 border-b border-zinc-200 px-4 py-2"
            >
              <button
                type="button"
                role="tab"
                aria-selected={tab === "notifikasi"}
                onClick={() => setTab("notifikasi")}
                className={`min-h-[44px] flex-1 rounded-lg px-3 text-sm font-medium transition-colors ${
                  tab === "notifikasi"
                    ? "bg-blue-50 text-[#1d4ed8]"
                    : "text-zinc-600 hover:bg-zinc-50"
                }`}
              >
                Notifikasi
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === "booking"}
                onClick={() => setTab("booking")}
                className={`min-h-[44px] flex-1 rounded-lg px-3 text-sm font-medium transition-colors ${
                  tab === "booking"
                    ? "bg-blue-50 text-[#1d4ed8]"
                    : "text-zinc-600 hover:bg-zinc-50"
                }`}
              >
                Booking saya
                {bookings.length > 0 ? (
                  <span className="ml-1.5 text-xs text-zinc-500">({bookings.length})</span>
                ) : null}
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto bg-zinc-50/60 p-4">
              {tab === "notifikasi" ? (
                <NotificationsClient initialItems={initialNotifications} />
              ) : bookings.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-zinc-300 bg-white px-4 py-8 text-center">
                  <p className="text-sm text-zinc-500">Belum ada booking test drive.</p>
                  <Link
                    href="/#booking"
                    onClick={() => setOpen(false)}
                    className="vf-btn vf-btn-primary mt-3 !min-h-10 !px-4 !text-sm"
                  >
                    Buat booking
                  </Link>
                </div>
              ) : (
                <ul className="space-y-2.5">
                  {bookings.map((b) => {
                    const status = isBookingStatus(b.status) ? b.status : "diajukan";
                    return (
                      <li key={b.id} className="rounded-2xl border border-zinc-200 bg-white p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="font-semibold text-ink">{b.model}</p>
                            <p className="mt-0.5 text-xs leading-5 text-zinc-500">{b.dealer}</p>
                          </div>
                          <span
                            className={`inline-block shrink-0 rounded-md px-2 py-1 text-xs font-medium ${STATUS_BADGE_CLASS[status]}`}
                          >
                            {STATUS_LABEL[status]}
                          </span>
                        </div>
                        <div className="mt-3 flex items-center justify-between gap-3 border-t border-zinc-100 pt-3">
                          <p className="text-sm text-zinc-700">
                            {formatTanggalPanjang(b.tanggal)}{" "}
                            <span className="text-zinc-500">· {formatJamSlot(b.slot)} WIB</span>
                          </p>
                          <Link
                            href={`/booking/${b.id}`}
                            onClick={() => setOpen(false)}
                            className="shrink-0 text-sm font-medium text-blue-700 underline underline-offset-2"
                          >
                            Detail
                          </Link>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </aside>
        </div>
      ) : null}
    </>
  );
}
