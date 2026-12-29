/** Skeleton instan saat berpindah antar halaman pembeli (rekomendasi, booking, simulasi). */
export default function PembeliLoading() {
  return (
    <div className="mx-auto w-full max-w-5xl animate-pulse space-y-6 px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <div className="h-9 w-56 rounded-lg bg-zinc-200" />
      <div className="h-4 w-full max-w-md rounded bg-zinc-200" />
      <div className="h-64 rounded-2xl bg-zinc-200/70" />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="h-36 rounded-2xl bg-zinc-200/70" />
        <div className="h-36 rounded-2xl bg-zinc-200/70" />
      </div>
    </div>
  );
}
