export default function Loading() {
  return (
    <div className="min-h-screen bg-paper" role="status" aria-live="polite" aria-busy="true">
      <p className="sr-only">Memuat halaman…</p>
      <div className="h-16 border-b border-zinc-200 bg-white" aria-hidden="true" />
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8" aria-hidden="true">
        <div className="h-8 w-64 max-w-full animate-pulse rounded-lg bg-zinc-200" />
        <div className="mt-8 h-6 w-44 animate-pulse rounded-md bg-zinc-200" />
        <div className="mt-4 h-56 animate-pulse rounded-2xl bg-white shadow-[0_2px_10px_rgba(16,24,40,0.04)]" />
        <div className="mt-8 h-6 w-40 animate-pulse rounded-md bg-zinc-200" />
        <div className="mt-4 h-72 animate-pulse rounded-2xl bg-white shadow-[0_2px_10px_rgba(16,24,40,0.04)]" />
        <div className="mt-8 h-6 w-48 animate-pulse rounded-md bg-zinc-200" />
        <div className="mt-4 h-48 animate-pulse rounded-2xl bg-white shadow-[0_2px_10px_rgba(16,24,40,0.04)]" />
      </div>
    </div>
  );
}
