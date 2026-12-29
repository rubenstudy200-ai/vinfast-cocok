import Link from "next/link";
import { VisitTracker } from "@/components/analytics/visit-tracker";
import { homeForRole } from "@/lib/auth/roles";
import { getCurrentUser } from "@/lib/auth/server";

const FITUR = [
  {
    judul: "Rekomendasi berbasis aturan",
    isi: "Skor kecocokan dari budget, jarak harian, jumlah penumpang, dan daya listrik rumah — maksimal 3 model, dengan alasan yang bisa dijelaskan.",
  },
  {
    judul: "Chatbot dengan sitasi",
    isi: "Tanya harga, jarak tempuh, charging, atau garansi. Jawaban hanya dari dokumen resmi yang tersedia dan selalu menyertakan sumber.",
  },
  {
    judul: "Simulasi biaya & booking",
    isi: "Perkiraan biaya kepemilikan, booking test drive di dealer pilihan, dan notifikasi status booking.",
  },
];

export default async function Home() {
  const current = await getCurrentUser();

  return (
    <main className="flex flex-1 flex-col bg-zinc-50 dark:bg-zinc-950">
      <VisitTracker />
      <header className="border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <span className="text-lg font-semibold tracking-tight text-emerald-800 dark:text-emerald-400">
            VinFast Cocok
          </span>
          <div className="flex items-center gap-2">
            {current ? (
              <Link
                href={homeForRole(current.profile.role)}
                className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-800"
              >
                Buka dasbor
              </Link>
            ) : (
              <>
                <Link
                  href="/masuk"
                  className="rounded-lg px-3 py-2 text-sm font-medium text-zinc-700 transition hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  Masuk
                </Link>
                <Link
                  href="/daftar"
                  className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-800"
                >
                  Daftar
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <section className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center gap-6 px-4 py-12 sm:px-6 sm:py-16">
        <p className="text-sm font-medium uppercase tracking-wide text-zinc-500">
          Proyek UAS AI dalam Bisnis
        </p>
        <h1 className="max-w-2xl text-4xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 sm:text-5xl">
          Temukan mobil listrik VinFast yang cocok dengan kebutuhan Anda
        </h1>
        <p className="max-w-2xl text-lg leading-8 text-zinc-600 dark:text-zinc-400">
          VinFast Cocok membantu calon pembeli di Indonesia memilih model
          berdasarkan budget, jarak tempuh harian, jumlah penumpang, dan daya
          listrik rumah — lengkap dengan sumber resmi, chatbot, dan booking test
          drive.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link
            href={current ? homeForRole(current.profile.role) : "/daftar"}
            className="rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800"
          >
            {current ? "Lanjut ke dasbor" : "Mulai sebagai calon pembeli"}
          </Link>
          <Link
            href="/masuk"
            className="rounded-lg border border-zinc-300 bg-white px-5 py-2.5 text-sm font-semibold text-zinc-800 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
          >
            Masuk ke akun
          </Link>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          {FITUR.map((f) => (
            <div
              key={f.judul}
              className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
            >
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                {f.judul}
              </h2>
              <p className="mt-1.5 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
                {f.isi}
              </p>
            </div>
          ))}
        </div>

        <div className="rounded-2xl border border-zinc-200 bg-white p-5 text-sm leading-6 text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
          <p className="font-medium text-zinc-900 dark:text-zinc-100">
            Akun demo (password diatur lewat .env saat seed)
          </p>
          <p className="mt-1">
            Calon pembeli, sales dealer, dan admin memiliki halaman berbeda yang
            dibatasi sesuai role: rekomendasi model, chatbot bersitasi, simulasi
            biaya, booking test drive, prospek sales, dan dashboard admin.
          </p>
        </div>

        <footer className="border-t border-zinc-200 pt-4 text-xs leading-5 text-zinc-500 dark:border-zinc-800">
          <p>
            VinFast Cocok adalah proyek kuliah UAS AI dalam Bisnis, bukan aplikasi
            resmi VinFast. VinFast adalah merek milik VinFast Auto.
          </p>
          <p className="mt-1">
            Jawaban AI dapat salah; konfirmasi ke sales sebelum keputusan pembelian.
          </p>
        </footer>
      </section>
    </main>
  );
}
