"use client";

import Link from "next/link";
import { useActionState } from "react";
import { masukAction } from "@/app/(auth)/actions";
import type { AuthActionState } from "@/lib/auth/types";

const initialState: AuthActionState = {};

const labelClass =
  "mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-600 dark:text-zinc-400";

export function LoginForm({ next }: { next?: string }) {
  const [state, formAction, pending] = useActionState(masukAction, initialState);

  return (
    <form action={formAction} className="space-y-4" noValidate>
      {next ? <input type="hidden" name="next" value={next} /> : null}

      <div>
        <label htmlFor="email" className={labelClass}>
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          placeholder="nama@contoh.com"
          className="vf-input"
          disabled={pending}
        />
      </div>

      <div>
        <label htmlFor="password" className={labelClass}>
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          placeholder="••••••••"
          className="vf-input"
          disabled={pending}
        />
      </div>

      {state.error ? (
        <p
          role="alert"
          className="rounded-sm border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300"
        >
          {state.error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="vf-btn vf-btn-primary w-full"
      >
        {pending ? "Memproses…" : "Masuk"}
      </button>

      <p className="text-center text-sm text-zinc-600 dark:text-zinc-400">
        Belum punya akun?{" "}
        <Link
          href="/daftar"
          className="font-medium text-emerald-700 underline underline-offset-2 hover:text-emerald-800 dark:text-emerald-400"
        >
          Daftar sebagai calon pembeli
        </Link>
      </p>
    </form>
  );
}
