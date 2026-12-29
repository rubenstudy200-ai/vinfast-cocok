"use client";

import { useActionState } from "react";
import { simpanProfilAction } from "@/app/(pembeli)/profil/actions";
import type { AuthActionState } from "@/lib/auth/types";

const initialState: AuthActionState = {};

const inputClass = "vf-input";
const labelClass = "mb-1.5 block text-sm font-medium text-ink";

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
          className="rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-800"
        >
          {state.success}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="vf-btn vf-btn-primary disabled:cursor-not-allowed"
      >
        {pending ? "Menyimpan…" : "Simpan profil"}
      </button>
    </form>
  );
}
