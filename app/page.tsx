/* eslint-disable @next/next/no-img-element -- foto resmi VinFast lokal dengan fallback/overlay khusus */
import Link from "next/link";
import { VisitTracker } from "@/components/analytics/visit-tracker";
import { ModelImage } from "@/components/media/model-image";
import { homeForRole } from "@/lib/auth/roles";
import { getCurrentUser } from "@/lib/auth/server";
import { isSupabaseConfigured } from "@/lib/auth/types";
import { createClient } from "@/lib/supabase/server";
import { formatDesimal, formatRupiah, formatTanggalPanjang } from "@/lib/utils/format";
import { modelImageSrc } from "@/lib/utils/images";

type LandingModel = {
  id: string;
  slug: string;
  nama: string;
  varian: string | null;
  harga_otr: number;
  jarak_tempuh_km: number;
  baterai_kwh: number;
  standar_jarak: string;
  gambar_url: string | null;
  sumber_url: string | null;
  diambil_pada: string | null;
};

const FITUR = [
  {
    nomor: "01",
    judul: "Rekomendasi berbasis aturan",
    isi: "Skor kecocokan transparan dari budget, jarak harian, penumpang, dan daya listrik rumah. Maksimal tiga model, dengan penjelasan yang bisa dipertanggungjawabkan.",
    href: "/rekomendasi",
    tautan: "Hitung rekomendasi",
  },
  {
    nomor: "02",
    judul: "Chatbot dengan sitasi",
    isi: "Tanya harga, jarak tempuh, charging, atau garansi. Jawaban hanya dari dokumen resmi yang tersedia dan selalu menyertakan sumber [S1]–[S5].",
    href: "/chat",
    tautan: "Buka chatbot",
  },
  {
    nomor: "03",
    judul: "Simulasi biaya kepemilikan",
    isi: "Bandingkan perkiraan biaya energi dan servis EV dengan mobil bensin. Semua asumsi dapat diubah sesuai kondisi Anda.",
    href: "/simulasi-biaya",
    tautan: "Hitung simulasi",
  },
  {
    nomor: "04",
    judul: "Booking test drive",
    isi: "Pilih dealer, tanggal, dan slot sesuai jam operasional. Status booking, riwayat, dan notifikasi tercatat rapi untuk pembeli dan sales.",
    href: "/booking",
    tautan: "Booking test drive",
  },
];

function ArrowRight({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className={className}>
      <path d="M3 10h13M11 4.5 16.5 10 11 15.5" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

function ArrowDown() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="h-5 w-5">
      <path d="M10 3v13M4.5 11 10 16.5 15.5 11" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
}

export default async function Home() {
  const current = await getCurrentUser();

  let models: LandingModel[] = [];
  if (isSupabaseConfigured()) {
    try {
      const supabase = await createClient();
      const { data, error } = await supabase
        .from("car_models")
        .select(
          "id, slug, nama, varian, harga_otr, jarak_tempuh_km, baterai_kwh, standar_jarak, gambar_url, sumber_url, diambil_pada",
        )
        .eq("aktif", true)
        .order("harga_otr", { ascending: true })
        .limit(9);
      if (error) {
        console.error("[landing] gagal memuat model:", error.message);
      } else {
        models = ((data ?? []) as unknown as LandingModel[]).map((m) => ({
          ...m,
          harga_otr: Number(m.harga_otr),
          jarak_tempuh_km: Number(m.jarak_tempuh_km),
          baterai_kwh: Number(m.baterai_kwh),
        }));
      }
    } catch (err) {
      console.error(
        "[landing] gagal memuat model:",
        err instanceof Error ? err.message : err,
      );
    }
  }

  const primaryHref = current
    ? current.profile.role === "pembeli"
      ? "/rekomendasi"
      : homeForRole(current.profile.role)
    : "/rekomendasi";

  return (
    <main className="flex flex-1 flex-col bg-paper text-ink dark:bg-zinc-950 dark:text-zinc-100">
      <VisitTracker />

      {/* ================================================================
          HERO + HEADER OVERLAY
      ================================================================= */}
      <section className="relative isolate flex min-h-[min(88vh,860px)] flex-col overflow-hidden bg-ink text-paper">
        <img
          src="/images/vinfast/hero-vf5.webp"
          alt="VinFast VF 5 di jalan pesisir Nha Trang — foto resmi VinFast"
          className="absolute inset-0 -z-20 h-full w-full object-cover object-center"
          fetchPriority="high"
        />
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(10,13,12,0.94)_0%,rgba(10,13,12,0.72)_42%,rgba(10,13,12,0.12)_100%)]" />
        <div className="absolute inset-x-0 bottom-0 -z-10 h-56 bg-gradient-to-t from-ink to-transparent" />

        <header className="absolute inset-x-0 top-0 z-20">
          <div className="mx-auto flex h-16 w-full max-w-[1320px] items-center justify-between gap-4 px-4 sm:h-20 sm:px-6 lg:px-8">
            <Link href="/" className="flex items-baseline gap-2 text-white">
              <span className="font-display text-xl font-semibold uppercase tracking-[0.1em] sm:text-2xl">
                VinFast
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-[0.26em] text-emerald-300 sm:text-[11px]">
                Cocok
              </span>
            </Link>

            <nav
              aria-label="Navigasi landing"
              className="hidden items-center gap-7 text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-200 lg:flex"
            >
              <a href="#tentang" className="transition-colors hover:text-white">
                Tentang VinFast
              </a>
              <a href="#model" className="transition-colors hover:text-white">
                Model
              </a>
              <a href="#cara-kerja" className="transition-colors hover:text-white">
                Cara Kerja
              </a>
              <a href="#fitur" className="transition-colors hover:text-white">
                Fitur
              </a>
            </nav>

            <div className="flex items-center gap-2">
              {current ? (
                <Link href={homeForRole(current.profile.role)} className="vf-btn vf-btn-light !min-h-9 !px-3.5 !text-xs">
                  Buka dasbor
                </Link>
              ) : (
                <>
                  <Link
                    href="/masuk"
                    className="hidden px-3 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-zinc-100 transition-colors hover:text-white sm:inline-flex"
                  >
                    Masuk
                  </Link>
                  <Link
                    href="/rekomendasi"
                    className="vf-btn vf-btn-light !min-h-9 !px-3.5 !text-xs"
                  >
                    Coba Rekomendasi
                  </Link>
                </>
              )}
            </div>
          </div>
        </header>

        <div className="mx-auto flex w-full max-w-[1320px] flex-1 flex-col justify-end px-4 pb-8 pt-32 sm:px-6 sm:pb-10 sm:pt-40 lg:px-8">
          <div className="max-w-3xl">
            <p className="vf-eyebrow vf-rise text-emerald-300">
              VinFast Cocok · Indonesia
            </p>
            <h1 className="vf-rise vf-rise-delay-1 mt-5 font-display text-[clamp(2.7rem,6.4vw,5.3rem)] font-medium uppercase leading-[0.95] tracking-[-0.015em] text-white">
              Temukan VinFast
              <br />
              yang cocok dengan
              <br />
              hidup Anda.
            </h1>
            <p className="vf-rise vf-rise-delay-2 mt-6 max-w-xl text-base leading-7 text-zinc-200 sm:text-lg">
              Rekomendasi model berbasis aturan yang transparan, penjelasan AI yang
              beralasan, chatbot bersitasi dokumen resmi, dan booking test drive di
              dealer pilihan.
            </p>
            <div className="vf-rise vf-rise-delay-2 mt-8 flex flex-wrap gap-3">
              <Link href={primaryHref} className="vf-btn vf-btn-primary">
                Mulai rekomendasi
                <ArrowRight />
              </Link>
              <Link href="/chat" className="vf-btn vf-btn-ghost-light">
                Tanya chatbot
              </Link>
              <a href="#model" className="vf-btn vf-btn-ghost-light hidden sm:inline-flex">
                Lihat model
              </a>
            </div>
          </div>

          <div className="mt-10 grid grid-cols-2 gap-px border-t border-white/20 pt-5 text-white sm:grid-cols-3 sm:gap-8">
            <div>
              <p className="font-display text-3xl font-medium leading-none sm:text-4xl">
                {models.length > 0 ? models.length : "9"}
                <span className="ml-1.5 text-base font-normal text-zinc-300">model</span>
              </p>
              <p className="mt-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-300">
                Mobil listrik VinFast
              </p>
            </div>
            <div>
              <p className="font-display text-3xl font-medium leading-none sm:text-4xl">
                NEDC
              </p>
              <p className="mt-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-300">
                Standar jarak tempuh
              </p>
            </div>
            <div className="hidden sm:block">
              <p className="font-display text-3xl font-medium leading-none sm:text-4xl">
                Aturan
              </p>
              <p className="mt-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-300">
                Skor transparan, bukan tebakan
              </p>
            </div>
          </div>
        </div>

        <div className="pointer-events-none absolute bottom-6 right-5 hidden text-white/70 sm:block lg:right-8">
          <ArrowDown />
        </div>
        <p className="absolute bottom-3 left-4 hidden text-[9px] uppercase tracking-[0.16em] text-white/45 sm:left-6 lg:left-8 xl:block">
          Foto: VinFast Indonesia — halaman About Us
        </p>
      </section>

      {/* ================================================================
          01 — TENTANG VINFAST (fakta terverifikasi About Us)
      ================================================================= */}
      <section id="tentang" className="scroll-mt-20 bg-paper text-ink dark:bg-zinc-950 dark:text-zinc-100">
        <div className="mx-auto w-full max-w-[1320px] px-4 py-20 sm:px-6 sm:py-24 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-12 lg:gap-14">
            <div className="lg:col-span-6">
              <p className="vf-eyebrow text-emerald-700 dark:text-emerald-400">
                01 — Tentang VinFast
              </p>
              <h2 className="mt-5 max-w-xl font-display text-[clamp(2.1rem,4vw,3.4rem)] font-medium uppercase leading-[1.02] tracking-[-0.015em]">
                Dari Vietnam untuk masa depan mobilitas listrik.
              </h2>
              <p className="mt-5 max-w-xl text-base leading-7 text-zinc-600 dark:text-zinc-400">
                VinFast adalah anggota <strong className="font-semibold text-ink dark:text-zinc-100">Vingroup</strong>,
                konglomerat swasta terbesar di Vietnam. Dalam{" "}
                <strong className="font-semibold text-ink dark:text-zinc-100">21 bulan</strong> sejak
                peluncuran, VinFast menjadi penjual mobil nomor 1 di Vietnam dan meluncurkan
                smart EV secara global pada 2022.
              </p>
              <p className="mt-4 max-w-xl text-base leading-7 text-zinc-600 dark:text-zinc-400">
                VinFast menekankan pengalaman pelanggan yang mulus, fitur design-centric,
                craftsmanship, standar keselamatan tinggi, dan sistem infotainment untuk
                gaya hidup yang personal. Misinya: membuka jalan menuju masa depan yang
                berkelanjutan.
              </p>

              <div className="mt-8 grid grid-cols-2 gap-px border-y border-zinc-200 bg-zinc-200 sm:grid-cols-3 dark:border-zinc-800 dark:bg-zinc-800">
                <div className="bg-paper px-4 py-4 dark:bg-zinc-950">
                  <p className="font-display text-3xl font-medium leading-none">#1</p>
                  <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-500">
                    Penjual mobil Vietnam
                  </p>
                </div>
                <div className="bg-paper px-4 py-4 dark:bg-zinc-950">
                  <p className="font-display text-3xl font-medium leading-none">21 bln</p>
                  <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-500">
                    Sejak peluncuran
                  </p>
                </div>
                <div className="col-span-2 bg-paper px-4 py-4 sm:col-span-1 dark:bg-zinc-950">
                  <p className="font-display text-3xl font-medium leading-none">2022</p>
                  <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-500">
                    Ekspansi smart EV global
                  </p>
                </div>
              </div>

              <p className="mt-5 text-xs leading-5 text-zinc-500">
                Sumber fakta &amp; gambar:{" "}
                <a
                  href="https://vinfastauto.id/en/about-us"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-emerald-700 underline underline-offset-2 hover:text-emerald-800 dark:text-emerald-400"
                >
                  vinfastauto.id/en/about-us
                </a>
                . VinFast Cocok adalah proyek akademik, bukan situs resmi VinFast.
              </p>
            </div>

            <div className="lg:col-span-6">
              <figure className="relative">
                <div className="overflow-hidden bg-zinc-200 dark:bg-zinc-900">
                  <img
                    src="/images/vinfast/about-vingroup.webp"
                    alt="Gedung dan kendaraan VinFast — foto resmi halaman About Us VinFast"
                    loading="lazy"
                    className="aspect-[4/3] w-full object-cover"
                  />
                </div>
                <figcaption className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[10px] uppercase tracking-[0.14em] text-zinc-500">
                  <span>Foto resmi: VinFast About Us</span>
                  <span>Vingroup · VinFast</span>
                </figcaption>
              </figure>

              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                <figure className="border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900">
                  <img
                    src="/images/vinfast/about-sustainable.webp"
                    alt="Lini produksi VinFast — foto resmi halaman About Us"
                    loading="lazy"
                    className="aspect-[4/3] w-full object-cover"
                  />
                  <figcaption className="mt-2 font-display text-sm font-medium uppercase tracking-[0.08em]">
                    Paving the way for a sustainable future.
                  </figcaption>
                </figure>
                <div className="flex flex-col justify-between border border-zinc-200 bg-ink p-5 text-paper dark:border-zinc-800">
                  <p className="vf-eyebrow text-emerald-300">Objektif</p>
                  <p className="mt-4 font-display text-2xl font-medium uppercase leading-[1.05]">
                    “The Machine That Builds The Machine.”
                  </p>
                  <p className="mt-4 text-xs leading-5 text-zinc-400">
                    Perpaduan desain, teknologi, dan manufaktur untuk membangun produsen
                    otomotif global pertama Vietnam.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================
          02 — MODEL (data resmi dari database)
      ================================================================= */}
      <section id="model" className="scroll-mt-20 bg-ink text-paper">
        <div className="mx-auto w-full max-w-[1320px] px-4 py-20 sm:px-6 sm:py-24 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-5">
            <div>
              <p className="vf-eyebrow text-emerald-300">02 — Jelajahi Model</p>
              <h2 className="mt-5 font-display text-[clamp(2.1rem,4vw,3.4rem)] font-medium uppercase leading-[1.02] tracking-[-0.015em] text-white">
                Sembilan karakter listrik.
              </h2>
              <p className="mt-3 max-w-xl text-sm leading-6 text-zinc-400">
                Harga OTR indikatif Jakarta “From/mulai” dan spesifikasi dari data resmi
                vinfastauto.id. Harga dapat berubah sewaktu-waktu.
              </p>
            </div>
            <Link
              href={primaryHref}
              className="vf-btn vf-btn-ghost-light shrink-0"
            >
              Cari yang cocok untuk saya
              <ArrowRight />
            </Link>
          </div>

          {models.length === 0 ? (
            <div className="mt-10 grid gap-4 sm:grid-cols-3">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="border border-white/10 bg-white/[0.03] p-5 text-sm text-zinc-400"
                >
                  <div className="flex aspect-[4/3] items-center justify-center border border-dashed border-white/15 text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-500">
                    Foto resmi belum tersedia
                  </div>
                  <p className="mt-4 font-display text-xl font-medium uppercase text-white">
                    Data model belum tersedia
                  </p>
                  <p className="mt-1 text-xs leading-5 text-zinc-400">
                    Konfigurasikan Supabase dan jalankan seed untuk menampilkan katalog
                    model resmi di sini.
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <ul className="mt-10 grid gap-px bg-white/10 sm:grid-cols-2 lg:grid-cols-3">
              {models.map((m) => (
                <li
                  key={m.id}
                  className="group flex flex-col bg-ink-soft transition-colors duration-200 hover:bg-[#151a17]"
                >
                  <div className="relative aspect-[4/3] overflow-hidden bg-[#e9ebe6]">
                    <ModelImage
                      src={modelImageSrc(m)}
                      alt={`${m.nama}${m.varian ? ` ${m.varian}` : ""} — foto resmi VinFast`}
                      className="h-full w-full object-contain p-4 transition-transform duration-500 group-hover:scale-[1.04] sm:p-5"
                    />
                    <span className="absolute left-4 top-4 rounded-sm bg-ink/85 px-2 py-1 text-[9px] font-semibold uppercase tracking-[0.16em] text-white">
                      {m.standar_jarak || "NEDC"}
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <h3 className="font-display text-xl font-medium uppercase leading-tight tracking-[0.01em] text-white">
                      {m.nama}
                      {m.varian ? (
                        <span className="ml-1.5 text-zinc-400">{m.varian}</span>
                      ) : null}
                    </h3>
                    <p className="mt-2 text-lg font-semibold tabular-nums text-emerald-300">
                      {formatRupiah(m.harga_otr)}
                    </p>
                    <p className="mt-0.5 text-[10px] uppercase tracking-[0.12em] text-zinc-500">
                      OTR indikatif Jakarta · dapat berubah
                      {m.diambil_pada ? ` · diambil ${formatTanggalPanjang(m.diambil_pada)}` : ""}
                    </p>

                    <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-white/10 pt-4 text-xs">
                      <div>
                        <dt className="text-[10px] uppercase tracking-[0.14em] text-zinc-500">
                          Jarak tempuh
                        </dt>
                        <dd className="mt-0.5 font-display text-2xl font-medium leading-none text-white">
                          {m.jarak_tempuh_km}
                          <span className="ml-1 text-xs font-normal text-zinc-400">km</span>
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[10px] uppercase tracking-[0.14em] text-zinc-500">
                          Baterai
                        </dt>
                        <dd className="mt-0.5 font-display text-2xl font-medium leading-none text-white">
                          {formatDesimal(m.baterai_kwh, 1)}
                          <span className="ml-1 text-xs font-normal text-zinc-400">kWh</span>
                        </dd>
                      </div>
                    </dl>

                    <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-white/10 pt-4 text-[11px] font-semibold uppercase tracking-[0.14em]">
                      <Link
                        href="/rekomendasi"
                        className="inline-flex items-center gap-1.5 text-emerald-300 transition-colors hover:text-white"
                      >
                        Hitung kecocokan <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                      <Link
                        href={`/booking?model=${encodeURIComponent(m.id)}`}
                        className="text-zinc-300 transition-colors hover:text-white"
                      >
                        Booking
                      </Link>
                      {m.sumber_url ? (
                        <a
                          href={m.sumber_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ml-auto text-zinc-500 transition-colors hover:text-white"
                        >
                          Sumber
                        </a>
                      ) : null}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <p className="mt-5 text-[10px] leading-5 text-zinc-500">
            Foto model: halaman resmi VinFast Indonesia. Harga &amp; spesifikasi mengikuti
            data terverifikasi pada tanggal ambil masing-masing model dan dapat berubah.
          </p>
        </div>
      </section>

      {/* ================================================================
          03 — CARA KERJA
      ================================================================= */}
      <section
        id="cara-kerja"
        className="scroll-mt-20 bg-paper text-ink dark:bg-zinc-950 dark:text-zinc-100"
      >
        <div className="mx-auto w-full max-w-[1320px] px-4 py-20 sm:px-6 sm:py-24 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-12 lg:gap-14">
            <div className="lg:col-span-4">
              <p className="vf-eyebrow text-emerald-700 dark:text-emerald-400">
                03 — Cara Kerja
              </p>
              <h2 className="mt-5 font-display text-[clamp(2.1rem,4vw,3.4rem)] font-medium uppercase leading-[1.02] tracking-[-0.015em]">
                Dari kebutuhan ke kunci test drive.
              </h2>
              <p className="mt-4 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
                Skor dan tingkat minat dihitung aturan kode — bukan tebakan LLM. AI hanya
                menjelaskan, menjawab dari dokumen, dan mengelompokkan kategori keraguan.
              </p>
              <figure className="mt-8 hidden border border-zinc-200 bg-white p-3 lg:block dark:border-zinc-800 dark:bg-zinc-900">
                <img
                  src="/images/vinfast/about-vfe34.webp"
                  alt="VinFast VF e34 — foto resmi halaman About Us"
                  loading="lazy"
                  className="aspect-[4/3] w-full object-cover"
                />
                <figcaption className="mt-2 text-[10px] uppercase tracking-[0.14em] text-zinc-500">
                  VinFast VF e34 · foto resmi VinFast
                </figcaption>
              </figure>
            </div>

            <ol className="lg:col-span-8">
              {[
                {
                  n: "01",
                  t: "Isi profil kebutuhan",
                  d: "Masukkan budget, jarak harian, jumlah penumpang, dan daya listrik rumah. Empat faktor ini menjadi dasar skor kecocokan.",
                },
                {
                  n: "02",
                  t: "Lihat skor & alasan",
                  d: "Sistem menghitung skor 4 faktor berbobot, mengurutkan maksimal 3 model, lalu LLM membantu menjelaskan hasilnya dalam bahasa sederhana. Jika AI gagal, alasan template tetap tampil.",
                },
                {
                  n: "03",
                  t: "Tanya, bandingkan, lalu booking",
                  d: "Gunakan chatbot bersitasi untuk menjawab keraguan, hitung biaya kepemilikan, lalu ajukan booking test drive dengan consent ke dealer pilihan.",
                },
              ].map((step) => (
                <li
                  key={step.n}
                  className="grid gap-3 border-t border-zinc-200 py-6 first:border-t-0 first:pt-0 sm:grid-cols-[5rem_1fr] sm:gap-6 dark:border-zinc-800"
                >
                  <span className="font-display text-4xl font-medium leading-none text-emerald-700 dark:text-emerald-400">
                    {step.n}
                  </span>
                  <div>
                    <h3 className="font-display text-2xl font-medium uppercase leading-tight">
                      {step.t}
                    </h3>
                    <p className="mt-2 max-w-2xl text-sm leading-6 text-zinc-600 dark:text-zinc-400">
                      {step.d}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* ================================================================
          04 — FITUR
      ================================================================= */}
      <section
        id="fitur"
        className="scroll-mt-20 border-t border-zinc-200 bg-white text-ink dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
      >
        <div className="mx-auto w-full max-w-[1320px] px-4 py-20 sm:px-6 sm:py-24 lg:px-8">
          <p className="vf-eyebrow text-emerald-700 dark:text-emerald-400">04 — Fitur</p>
          <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
            <h2 className="max-w-2xl font-display text-[clamp(2.1rem,4vw,3.4rem)] font-medium uppercase leading-[1.02] tracking-[-0.015em]">
              Satu ruang untuk semua pertimbangan.
            </h2>
            <p className="max-w-sm text-sm leading-6 text-zinc-600 dark:text-zinc-400">
              Semua angka krusial dapat diverifikasi; materi yang belum tersedia selalu
              diberi label jelas, tidak dikarang.
            </p>
          </div>

          <div className="mt-10 grid gap-px bg-zinc-200 sm:grid-cols-2 dark:bg-zinc-800">
            {FITUR.map((f) => (
              <article
                key={f.nomor}
                className="flex flex-col justify-between bg-white p-6 transition-colors duration-200 hover:bg-paper sm:p-8 dark:bg-zinc-900 dark:hover:bg-zinc-950"
              >
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-display text-sm font-semibold tracking-[0.16em] text-emerald-700 dark:text-emerald-400">
                      {f.nomor}
                    </span>
                    <span className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
                  </div>
                  <h3 className="mt-5 font-display text-2xl font-medium uppercase leading-tight">
                    {f.judul}
                  </h3>
                  <p className="mt-3 max-w-xl text-sm leading-6 text-zinc-600 dark:text-zinc-400">
                    {f.isi}
                  </p>
                </div>
                <Link
                  href={f.href}
                  className="mt-6 inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-emerald-700 transition-colors hover:text-emerald-900 dark:text-emerald-400 dark:hover:text-emerald-200"
                >
                  {f.tautan} <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </article>
            ))}
          </div>

          <div className="mt-6 grid gap-4 border border-zinc-200 bg-paper p-5 text-sm leading-6 text-zinc-600 sm:grid-cols-3 sm:p-6 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400">
            <div>
              <p className="font-display text-base font-medium uppercase tracking-[0.08em] text-ink dark:text-zinc-100">
                Untuk sales
              </p>
              <p className="mt-1">
                Prospek ber-consent terurut berdasarkan tingkat minat aturan kode; kategori
                keraguan membantu menyiapkan percakapan.
              </p>
            </div>
            <div>
              <p className="font-display text-base font-medium uppercase tracking-[0.08em] text-ink dark:text-zinc-100">
                Untuk admin
              </p>
              <p className="mt-1">
                Dashboard funnel, kategori keraguan, model diminati, dan pertanyaan chatbot
                yang belum terjawab.
              </p>
            </div>
            <div>
              <p className="font-display text-base font-medium uppercase tracking-[0.08em] text-ink dark:text-zinc-100">
                Kejujuran data
              </p>
              <p className="mt-1">
                Harga OTR indikatif Jakarta dan spesifikasi selalu disertai tanggal ambil
                serta tautan sumber resmi.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================
          FINAL CTA + FOOTER
      ================================================================= */}
      <section className="relative isolate overflow-hidden bg-ink text-paper">
        <img
          src="/images/vinfast/about-sustainable.webp"
          alt=""
          aria-hidden="true"
          loading="lazy"
          className="absolute inset-0 -z-20 h-full w-full object-cover opacity-35"
        />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-ink via-ink/85 to-ink/50" />
        <div className="mx-auto flex w-full max-w-[1320px] flex-col items-start justify-between gap-8 px-4 py-20 sm:px-6 sm:py-24 lg:flex-row lg:items-end lg:px-8">
          <div>
            <p className="vf-eyebrow text-emerald-300">Mulai sekarang</p>
            <h2 className="mt-5 max-w-2xl font-display text-[clamp(2.2rem,4.5vw,3.8rem)] font-medium uppercase leading-[0.98] tracking-[-0.015em] text-white">
              Siap menemukan VinFast Anda?
            </h2>
            <p className="mt-4 max-w-xl text-sm leading-6 text-zinc-300">
              Mulai dari rekomendasi berbasis aturan, atau langsung tanyakan kebutuhan Anda
              ke chatbot.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href={primaryHref} className="vf-btn vf-btn-primary">
              Mulai rekomendasi <ArrowRight />
            </Link>
            <Link href="/simulasi-biaya" className="vf-btn vf-btn-ghost-light">
              Simulasi biaya
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-white/10 bg-ink text-zinc-400">
        <div className="mx-auto grid w-full max-w-[1320px] gap-8 px-4 py-10 text-xs leading-5 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
          <div className="lg:col-span-2">
            <p className="flex items-baseline gap-2">
              <span className="font-display text-lg font-semibold uppercase tracking-[0.1em] text-white">
                VinFast
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-[0.24em] text-emerald-400">
                Cocok
              </span>
            </p>
            <p className="mt-2 max-w-md">
              VinFast Cocok adalah proyek kuliah UAS AI dalam Bisnis, bukan aplikasi resmi
              VinFast. VinFast adalah merek milik VinFast Auto.
            </p>
            <p className="mt-2 max-w-md">
              Jawaban AI dapat salah; konfirmasi ke sales sebelum keputusan pembelian. Skor
              adalah indeks kecocokan berbasis aturan, bukan prediksi atau probabilitas.
            </p>
          </div>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-white">
              Sumber resmi
            </p>
            <ul className="mt-2 space-y-1.5">
              <li>
                <a
                  href="https://vinfastauto.id/en/about-us"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="transition-colors hover:text-white"
                >
                  VinFast About Us
                </a>
              </li>
              <li>
                <a
                  href="https://vinfastauto.id/id/price-list"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="transition-colors hover:text-white"
                >
                  Price List Indonesia
                </a>
              </li>
              <li>
                <a
                  href="https://vinfastauto.id"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="transition-colors hover:text-white"
                >
                  vinfastauto.id
                </a>
              </li>
            </ul>
          </div>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-white">
              Kredit gambar
            </p>
            <p className="mt-2">
              Foto kendaraan &amp; fasilitas: halaman resmi VinFast Indonesia. Materi yang
              belum tersedia ditampilkan sebagai placeholder berlabel.
            </p>
          </div>
        </div>
        <div className="border-t border-white/10">
          <div className="mx-auto flex w-full max-w-[1320px] flex-wrap items-center justify-between gap-2 px-4 py-4 text-[10px] uppercase tracking-[0.14em] text-zinc-500 sm:px-6 lg:px-8">
            <span>VinFast Cocok · Proyek UAS AI dalam Bisnis</span>
            <span>Harga dapat berubah · Data dummy untuk akun demo</span>
          </div>
        </div>
      </footer>
    </main>
  );
}
