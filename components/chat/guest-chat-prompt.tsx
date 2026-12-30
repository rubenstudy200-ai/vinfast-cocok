"use client";

import Link from "next/link";
import { useState } from "react";

/**
 * Tombol chatbot untuk tamu (belum login): membuka panel singkat bergaya
 * welcome yang mengarahkan ke pop-up login karena sesi chat terikat akun.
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
          className="fixed bottom-20 left-3 right-3 z-[70] flex h-[min(480px,calc(100dvh-6.5rem))] flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-[linear-gradient(180deg,#686868_0%,#575757_52%,#4b4b4b_100%)] text-white shadow-2xl sm:left-auto sm:right-4 sm:w-[400px]"
        >
          <div className="flex shrink-0 items-center justify-end px-4 pt-4">
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Tutup"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full text-white transition-colors hover:bg-white/10"
            >
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="h-5 w-5">
                <path
                  d="M6 9l6 6 6-6"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-5 pt-6">
            <h2 className="text-[26px] font-bold leading-tight tracking-tight text-white">
              Welcome to VinFast Cocok
            </h2>
            <p className="mt-4 text-[15px] leading-6 text-white/90">
              Masuk dulu yuk, Kak — biar saya bisa bantu jawab soal model VinFast, harga, garansi,
              sampai menyimpan riwayat chat Anda.
            </p>
          </div>
          <div className="shrink-0 bg-white px-5 pb-5 pt-4">
            <div className="grid gap-2">
              <Link
                href="/masuk?next=/"
                className="inline-flex min-h-12 items-center justify-center rounded-xl bg-[#5b5b5b] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#4a4a4a]"
              >
                Masuk untuk chat
              </Link>
              <Link
                href="/masuk?next=/&daftar=1"
                className="inline-flex min-h-12 items-center justify-center rounded-xl border border-zinc-200 bg-white px-4 text-sm font-semibold text-ink transition-colors hover:bg-zinc-50"
              >
                Daftar akun
              </Link>
            </div>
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
