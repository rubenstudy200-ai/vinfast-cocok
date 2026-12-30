/** Skeleton instan saat berpindah antar halaman sales. */
export default function SalesLoading() {
  return (
    <div className="animate-pulse space-y-5" aria-busy="true" aria-label="Memuat halaman">
      <div className="h-7 w-48 rounded-lg bg-zinc-200" />
      <div className="h-10 w-64 rounded-xl bg-zinc-200/70" />
      <div className="rounded-2xl bg-white p-5 shadow-[0_2px_10px_rgba(16,24,40,0.04)]">
        <div className="h-4 w-36 rounded bg-zinc-200" />
        <div className="mt-4 space-y-3">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-16 rounded-xl bg-zinc-100" />
          ))}
        </div>
      </div>
    </div>
  );
}
