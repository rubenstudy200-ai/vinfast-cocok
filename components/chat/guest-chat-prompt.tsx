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
          className="fixed bottom-20 left-3 right-3 z-[70] flex h-[min(480px,calc(100dvh-6.5rem))] flex-col overflow-hidden rounded-2xl bg-white text-ink shadow-[0_24px_60px_-20px_rgba(16,24,40,0.35)] sm:left-auto sm:right-4 sm:w-[400px]"
        >
          <div className="min-h-0 flex-1 overflow-y-auto bg-[#f7f8fa] px-5 pb-4 pt-7">
            <h2 className="text-[24px] font-bold leading-tight tracking-tight text-ink">
              Welcome to VinFast Cocok
            </h2>
            <p className="mt-2 text-sm leading-6 text-zinc-600">
              Masuk dulu yuk, Kak — biar saya bisa bantu jawab soal model VinFast, harga, garansi,
              sampai menyimpan riwayat chat Anda.
            </p>
          </div>
          <div className="shrink-0 border-t border-zinc-100 bg-white px-5 pb-4 pt-3">
            <div className="grid gap-2">
              <Link
                href="/masuk?next=/"
                className="inline-flex min-h-12 items-center justify-center rounded-xl bg-[#1d4ed8] px-4 text-sm font-semibold text-white transition-colors hover:bg-blue-800"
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
