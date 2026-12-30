/** Skeleton instan saat membuka halaman notifikasi. */
export default function NotifikasiLoading() {
  return (
    <div className="mx-auto w-full max-w-3xl animate-pulse space-y-5" aria-busy="true" aria-label="Memuat notifikasi">
      <div className="h-7 w-40 rounded-lg bg-zinc-200" />
      <div className="space-y-2.5">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="h-24 rounded-2xl bg-white shadow-[0_2px_10px_rgba(16,24,40,0.04)]"
          />
        ))}
      </div>
    </div>
  );
}
