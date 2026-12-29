import type { ReactNode } from "react";

/** Halaman placeholder berlabel jelas untuk fitur yang dibangun pada langkah berikutnya. */
export function PlaceholderPage({
  title,
  description,
  step,
  children,
}: {
  title: string;
  description: string;
  step: string;
  children?: ReactNode;
}) {
  return (
    <section className="mx-auto max-w-3xl">
      <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
        {step}
      </p>
      <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 sm:text-3xl">
        {title}
      </h1>
      <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
        {description}
      </p>
      <div className="mt-6 rounded-2xl border border-dashed border-zinc-300 bg-white p-5 text-sm leading-6 text-zinc-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400">
        <p className="font-medium text-zinc-900 dark:text-zinc-100">
          Halaman ini masih placeholder.
        </p>
        <p className="mt-1">
          Fitur belum tersedia — akan dibangun pada langkah pengembangan
          berikutnya sesuai PRD.
        </p>
        {children ? <div className="mt-3">{children}</div> : null}
      </div>
    </section>
  );
}
