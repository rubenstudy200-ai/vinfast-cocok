"use client";

import { useEffect, useState } from "react";
import { LOGIN_OPEN_EVENT } from "@/lib/login-event";
import type { DemoAccountId } from "@/lib/auth/demo-accounts";
import { DemoLoginButtons } from "./demo-login-buttons";
import { LoginForm } from "./login-form";

/**
 * Pop-up login yang muncul di atas halaman web saat ini (latar halaman
 * diblur, bukan gambar penuh). Dibuka dari tombol "Masuk" di header atau
 * parameter ?login=1, dan hanya tampil saat dipicu.
 */
export function LoginModal({
  availability,
  next,
  initialOpen = false,
}: {
  availability: Partial<Record<DemoAccountId, boolean>>;
  next?: string;
  initialOpen?: boolean;
}) {
  const [open, setOpen] = useState(initialOpen);

  useEffect(() => {
    const buka = (e: Event) => {
      e.preventDefault();
      setOpen(true);
    };
    window.addEventListener(LOGIN_OPEN_EVENT, buka);
    return () => window.removeEventListener(LOGIN_OPEN_EVENT, buka);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  if (!open) return null;

  // Bila `next` tidak diberikan (mis. pop-up dibuka dari header di /booking),
  // arahkan kembali ke halaman saat ini setelah login.
  const nextTujuan =
    next ??
    (typeof window !== "undefined" &&
    window.location.pathname !== "/" &&
    !window.location.pathname.startsWith("/masuk") &&
    !window.location.pathname.startsWith("/daftar")
      ? `${window.location.pathname}${window.location.search}`
      : undefined);

  return (
    <div
      className="fixed inset-0 z-[150] flex items-center justify-center overflow-y-auto bg-zinc-950/45 p-4 backdrop-blur-md"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) setOpen(false);
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="login-modal-title"
        className="relative my-auto w-full max-w-md rounded-3xl border border-white/50 bg-white p-6 text-ink shadow-[0_30px_80px_-20px_rgba(0,0,0,0.6)] sm:p-7"
      >
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Tutup login"
          className="absolute right-3 top-3 inline-flex h-10 w-10 items-center justify-center rounded-full border border-zinc-200 text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-ink"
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

        <h1
          id="login-modal-title"
          className="pr-10 text-2xl font-bold leading-tight tracking-[-0.02em] text-ink"
        >
          Login ke VinFast Cocok
        </h1>

        <div className="mt-5">
          <DemoLoginButtons availability={availability} next={nextTujuan} compact />
        </div>

        <div className="my-5 flex items-center gap-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-500">
          <span className="h-px flex-1 bg-zinc-200" />
          atau masuk manual
          <span className="h-px flex-1 bg-zinc-200" />
        </div>

        <LoginForm next={nextTujuan} />
      </div>
    </div>
  );
}
