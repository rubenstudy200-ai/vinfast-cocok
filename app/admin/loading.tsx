/** Skeleton instan saat berpindah antar halaman admin. */
export default function AdminLoading() {
  return (
    <div className="animate-pulse space-y-5" aria-busy="true" aria-label="Memuat halaman">
      <div className="h-7 w-48 rounded-lg bg-zinc-200" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="rounded-2xl bg-white p-5 shadow-[0_2px_10px_rgba(16,24,40,0.04)]"
          >
            <div className="h-4 w-24 rounded bg-zinc-200" />
            <div className="mt-4 h-8 w-20 rounded bg-zinc-200" />
            <div className="mt-3 h-3 w-32 rounded bg-zinc-100" />
          </div>
        ))}
      </div>
      <div className="rounded-2xl bg-white p-5 shadow-[0_2px_10px_rgba(16,24,40,0.04)]">
        <div className="h-4 w-40 rounded bg-zinc-200" />
        <div className="mt-4 space-y-3">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="h-11 rounded-xl bg-zinc-100" />
          ))}
        </div>
      </div>
    </div>
  );
}
