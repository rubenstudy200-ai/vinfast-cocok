"use client";

import { useActionState } from "react";
import { masukDemoAction } from "@/app/(auth)/actions";
import {
  DEMO_ACCOUNTS,
  type DemoAccount,
  type DemoAccountId,
} from "@/lib/auth/demo-accounts";
import { ROLE_LABEL } from "@/lib/auth/roles";
import type { AuthActionState } from "@/lib/auth/types";

const initialState: AuthActionState = {};

function DemoAccountButton({
  account,
  available,
  next,
}: {
  account: DemoAccount;
  available: boolean;
  next?: string;
}) {
  const [state, formAction, pending] = useActionState(masukDemoAction, initialState);

  return (
    <div>
      <form action={formAction}>
        <input type="hidden" name="accountId" value={account.id} />
        {next ? <input type="hidden" name="next" value={next} /> : null}
        <button
          type="submit"
          disabled={pending || !available}
          title={
            available
              ? `Masuk sebagai ${account.label} (${account.email})`
              : `Password akun demo belum diatur (${account.envKey})`
          }
          className="group flex h-full w-full flex-col border border-zinc-200 bg-white p-3.5 text-left transition-colors duration-150 hover:border-emerald-600 hover:bg-paper disabled:cursor-not-allowed disabled:opacity-55 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-emerald-500 dark:hover:bg-zinc-950"
        >
          <span className="flex w-full items-center justify-between gap-2">
            <span className="font-display text-base font-semibold uppercase tracking-[0.03em] text-ink group-hover:text-emerald-800 dark:text-zinc-100 dark:group-hover:text-emerald-300">
              {pending ? "Memproses…" : account.label}
            </span>
            <span className="rounded-sm border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.12em] text-zinc-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-400">
              {ROLE_LABEL[account.role]}
            </span>
          </span>
          <span className="mt-1 block truncate text-xs text-zinc-500 dark:text-zinc-400">
            {account.email}
          </span>
          <span className="mt-1.5 block text-[11px] leading-4 text-zinc-500 dark:text-zinc-400">
            {account.description}
          </span>
          {!available ? (
            <span className="mt-1.5 block text-[10px] font-medium uppercase tracking-[0.1em] text-amber-700 dark:text-amber-400">
              Belum tersedia — env {account.envKey} kosong
            </span>
          ) : null}
        </button>
      </form>
      {state.error ? (
        <p
          role="alert"
          className="mt-1.5 rounded-sm border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300"
        >
          {state.error}
        </p>
      ) : null}
    </div>
  );
}

/**
 * Pilihan akun demo untuk masuk cepat. Hanya mengirim `accountId` ke server
 * action; password demo dibaca server dari env DEMO_*_PASSWORD.
 */
export function DemoLoginButtons({
  availability,
  next,
}: {
  availability: Partial<Record<DemoAccountId, boolean>>;
  next?: string;
}) {
  return (
    <section aria-labelledby="demo-login-heading" className="mb-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2
          id="demo-login-heading"
          className="font-display text-lg font-semibold uppercase tracking-[0.04em] text-ink dark:text-zinc-100"
        >
          Masuk cepat dengan akun demo
        </h2>
        <span className="rounded-sm border border-zinc-200 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-zinc-500 dark:border-zinc-700">
          Data dummy
        </span>
      </div>
      <p className="mt-1 text-xs leading-5 text-zinc-500">
        Pilih role untuk uji coba. Password tidak ditampilkan; tombol membaca kredensial
        dari environment server.
      </p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {DEMO_ACCOUNTS.map((account) => (
          <DemoAccountButton
            key={account.id}
            account={account}
            available={availability[account.id] === true}
            next={next}
          />
        ))}
      </div>
    </section>
  );
}
