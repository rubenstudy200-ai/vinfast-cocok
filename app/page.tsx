export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-6 px-6 py-16">
      <p className="text-sm font-medium uppercase tracking-wide text-zinc-500">
        Proyek UAS AI dalam Bisnis
      </p>
      <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
        VinFast Cocok
      </h1>
      <p className="text-lg leading-8 text-zinc-600 dark:text-zinc-400">
        Temukan mobil listrik VinFast yang sesuai dengan budget, jarak harian,
        jumlah penumpang, dan daya listrik rumah Anda — lengkap dengan sumber
        resmi dan booking test drive.
      </p>
      <div className="rounded-2xl border border-zinc-200 p-5 text-sm leading-6 text-zinc-600 dark:border-zinc-800 dark:text-zinc-400">
        <p className="font-medium text-zinc-900 dark:text-zinc-100">
          Tahap pengembangan: Langkah 1 selesai
        </p>
        <p className="mt-1">
          Proyek Next.js + Supabase sudah disiapkan. Halaman fitur (rekomendasi,
          chatbot, booking, sales, admin) dibangun pada langkah berikutnya.
        </p>
      </div>
      <footer className="border-t border-zinc-200 pt-4 text-xs leading-5 text-zinc-500 dark:border-zinc-800">
        VinFast Cocok adalah proyek kuliah UAS AI dalam Bisnis, bukan aplikasi
        resmi VinFast. VinFast adalah merek milik VinFast Auto.
      </footer>
    </main>
  );
}
