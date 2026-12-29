"use client";

import { useActionState } from "react";
import { simpanProfilAction } from "@/app/(pembeli)/profil/actions";
import type { AuthActionState } from "@/lib/auth/types";

const initialState: AuthActionState = {};

const inputClass =
  "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100";
const labelClass = "mb-1 block text-sm font-medium text-zinc-800 dark:text-zinc-200";

export function ProfileForm({
  nama,
  telepon,
}: {
  nama: string;
  telepon: string | null;
}) {
  const [state, formAction, pending] = useActionState(simpanProfilAction, initialState);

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
          defaultValue={nama}
          className={inputClass}
          disabled={pending}
        />
      </div>

      <div>
        <label htmlFor="telepon" className={labelClass}>
          Nomor telepon <span className="font-normal text-zinc-500">(opsional)</span>
        </label>
        <input
          id="telepon"
          name="telepon"
          type="tel"
          autoComplete="tel"
          maxLength={20}
          defaultValue={telepon ?? ""}
          placeholder="08xx-xxxx-xxxx"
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
      {state.success ? (
        <p
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300"
        >
          {state.success}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? "Menyimpan…" : "Simpan profil"}
      </button>
    </form>
  );
}
