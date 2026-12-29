export default function Loading() {
  return (
    <div className="min-h-screen bg-white" role="status" aria-live="polite" aria-busy="true">
      <p className="sr-only">Memuat halaman…</p>
      <div className="h-16 border-b border-zinc-800 bg-ink" aria-hidden="true" />
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8" aria-hidden="true">
        <div className="h-10 w-64 max-w-full animate-pulse bg-zinc-200" />
        <div className="mt-6 grid grid-cols-3 border-y border-zinc-200">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className={`py-4 ${i > 0 ? "border-l border-zinc-200 pl-4" : "pr-4"}`}
            >
              <div className="h-7 w-12 animate-pulse bg-zinc-200" />
              <div className="mt-2 h-3 w-24 max-w-full animate-pulse bg-zinc-100" />
            </div>
          ))}
        </div>
        <div className="mt-12 h-7 w-48 animate-pulse bg-zinc-200" />
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div className="h-56 animate-pulse border border-zinc-200 bg-zinc-50" />
          <div className="h-56 animate-pulse border border-zinc-200 bg-zinc-50" />
        </div>
        <div className="mt-10 h-7 w-40 animate-pulse bg-zinc-200" />
        <div className="mt-5 h-36 animate-pulse border border-zinc-200 bg-zinc-50" />
      </div>
    </div>
  );
}
