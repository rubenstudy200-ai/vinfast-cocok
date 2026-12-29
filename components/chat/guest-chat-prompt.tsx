"use client";

import Link from "next/link";
import { useState } from "react";

/**
 * Tombol chatbot untuk tamu (belum login): membuka panel singkat yang
 * mengarahkan ke halaman masuk karena sesi chat terikat akun pengguna.
 */
export function GuestChatPrompt() {
  const [open, setOpen] = useState(false);

  return (
    <>
      {open ? (
        <div
          id="guest-chat-panel"
          role="dialog"
          aria-label="Tanya chatbot"
          className="fixed bottom-20 left-3 right-3 z-[70] rounded-2xl border border-zinc-200 bg-white p-5 shadow-2xl sm:left-auto sm:right-4 sm:w-[360px]"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-base font-semibold tracking-tight text-ink">Tanya chatbot</p>
              <p className="mt-1 text-sm leading-6 text-zinc-600">
                Masuk dulu yuk, Kak — biar saya bisa bantu jawab soal model VinFast, harga,
                garansi, sampai menyimpan riwayat chat Anda.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Tutup"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-zinc-200 text-zinc-600 transition-colors hover:bg-zinc-50"
            >
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="h-5 w-5">
                <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/masuk?next=/" className="vf-btn vf-btn-primary !min-h-11 !px-4 !text-sm">
              Masuk untuk chat
            </Link>
            <Link
              href="/masuk?next=/&daftar=1"
              className="vf-btn vf-btn-outline !min-h-11 !px-4 !text-sm"
            >
              Daftar akun
            </Link>
          </div>
        </div>
      ) : null}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? "Tutup chatbot" : "Buka chatbot"}
        aria-expanded={open}
        aria-controls="guest-chat-panel"
        className="fixed bottom-4 right-4 z-[70] inline-flex h-14 w-14 items-center justify-center rounded-full bg-blue-700 text-white shadow-lg transition-colors hover:bg-blue-800"
      >
        {open ? (
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="h-6 w-6">
            <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="h-6 w-6">
            <path
              d="M4.5 6.5A2.5 2.5 0 0 1 7 4h10a2.5 2.5 0 0 1 2.5 2.5v7A2.5 2.5 0 0 1 17 16H9l-4.5 3.5V6.5Z"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path d="M8 8.5h8M8 11.5h5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        )}
      </button>
    </>
  );
}
