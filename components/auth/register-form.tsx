"use client";

import Link from "next/link";
import { useActionState } from "react";
import { daftarAction } from "@/app/(auth)/actions";
import type { AuthActionState } from "@/lib/auth/types";

const initialState: AuthActionState = {};

const inputClass =
  "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100";
const labelClass = "mb-1 block text-sm font-medium text-zinc-800 dark:text-zinc-200";

export function RegisterForm() {
  const [state, formAction, pending] = useActionState(daftarAction, initialState);

  return (
    <form action={formAction} className="space-y-4" noValidate>
      <div>
        <label htmlFor="nama" className={labelClass}>
          Nama lengkap
        </label>
        <input
          id="nama"
          name="nama"
          type="text"
          autoComplete="name"
          required
          minLength={2}
          maxLength={80}
          placeholder="Nama Anda"
          className={inputClass}
          disabled={pending}
        />
      </div>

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
          className={inputClass}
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
          autoComplete="new-password"
          required
          minLength={8}
          maxLength={72}
          placeholder="Minimal 8 karakter"
          className={inputClass}
          disabled={pending}
        />
      </div>

      <div>
        <label htmlFor="konfirmasi" className={labelClass}>
          Konfirmasi password
        </label>
        <input
          id="konfirmasi"
          name="konfirmasi"
          type="password"
          autoComplete="new-password"
          required
          placeholder="Ulangi password"
          className={inputClass}
          disabled={pending}
        />
      </div>

      {state.error ? (
        <p
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300"
        >
          {state.error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? "Memproses…" : "Daftar"}
      </button>

      <p className="text-center text-sm text-zinc-600 dark:text-zinc-400">
        Sudah punya akun?{" "}
        <Link href="/masuk" className="font-medium text-emerald-700 hover:underline dark:text-emerald-400">
          Masuk di sini
        </Link>
      </p>
    </form>
  );
}
