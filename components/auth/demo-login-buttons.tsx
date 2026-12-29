"use client";

import { useActionState } from "react";
import { masukDemoAction } from "@/app/(auth)/actions";
import {
  DEMO_ACCOUNTS,
  type DemoAccount,
  type DemoAccountId,
} from "@/lib/auth/demo-accounts";
import { ROLE_LABEL, type AppRole } from "@/lib/auth/roles";
import type { AuthActionState } from "@/lib/auth/types";

const initialState: AuthActionState = {};

const ROLE_STYLE: Record<AppRole, string> = {
  admin:
    "border-violet-200 bg-violet-50 hover:bg-violet-100 dark:border-violet-900 dark:bg-violet-950/50 dark:hover:bg-violet-950",
  sales:
    "border-sky-200 bg-sky-50 hover:bg-sky-100 dark:border-sky-900 dark:bg-sky-950/50 dark:hover:bg-sky-950",
  pembeli:
    "border-emerald-200 bg-emerald-50 hover:bg-emerald-100 dark:border-emerald-900 dark:bg-emerald-950/50 dark:hover:bg-emerald-950",
};

const ROLE_BADGE: Record<AppRole, string> = {
  admin: "bg-violet-200 text-violet-900 dark:bg-violet-900 dark:text-violet-100",
  sales: "bg-sky-200 text-sky-900 dark:bg-sky-900 dark:text-sky-100",
  pembeli: "bg-emerald-200 text-emerald-900 dark:bg-emerald-900 dark:text-emerald-100",
};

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
          className={`w-full rounded-xl border p-3 text-left transition disabled:cursor-not-allowed disabled:opacity-60 ${ROLE_STYLE[account.role]}`}
        >
          <span className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              {pending ? "Memproses…" : account.label}
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${ROLE_BADGE[account.role]}`}
            >
              {ROLE_LABEL[account.role]}
            </span>
          </span>
          <span className="mt-0.5 block truncate text-xs text-zinc-600 dark:text-zinc-400">
            {account.email}
          </span>
          <span className="mt-1 block text-[11px] leading-4 text-zinc-500">
            {account.description}
          </span>
          {!available ? (
            <span className="mt-1 block text-[11px] font-medium text-amber-700 dark:text-amber-400">
              Belum tersedia (env {account.envKey} belum diisi di server)
            </span>
          ) : null}
        </button>
      </form>
      {state.error ? (
        <p
          role="alert"
          className="mt-1.5 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300"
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
    <section aria-labelledby="demo-login-heading" className="mb-5">
      <h2
        id="demo-login-heading"
        className="text-sm font-semibold text-zinc-900 dark:text-zinc-100"
      >
        Masuk cepat dengan akun demo
      </h2>
      <p className="mt-1 text-xs leading-5 text-zinc-500">
        Data dummy untuk uji coba. Password tidak ditampilkan; tombol memakai kredensial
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
