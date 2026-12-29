"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ModelImage } from "@/components/media/model-image";
import { CountUp } from "@/components/ui/count-up";
import { CHAT_OPEN_EVENT } from "@/lib/chat-event";
import {
  DAYA_RUMAH_VA_OPTIONS,
  FLAG_KURSI_KURANG_1,
  FLAG_PERLU_CHARGING,
} from "@/lib/scoring/constants";
import { modelImageSrc } from "@/lib/utils/images";
import type {
  RecommendationResponse,
  RecommendationResultItem,
} from "@/lib/scoring/recommend";
import {
  formatDesimal,
  formatRupiah,
  formatTanggalPanjang,
} from "@/lib/utils/format";

const DISCLAIMER_REKOMENDASI =
  "Aplikasi hanya memuat model VinFast; skor adalah indeks kecocokan berbasis aturan, bukan prediksi atau probabilitas.";

export type ShowcaseModel = {
  id: string;
  slug: string;
  nama: string;
  varian: string | null;
  harga_otr: number;
  jarak_tempuh_km: number;
  baterai_kwh: number;
  kursi: number | null;
  standar_jarak: string;
  gambar_url: string | null;
  diambil_pada: string | null;
  sumber_url: string | null;
};

type Tahap = "pilih" | "form" | "hasil";
type Arah = "maju" | "mundur";

function namaLengkap(model: {
  nama: string;
  varian: string | null;
}): string {
  return model.varian ? `${model.nama} ${model.varian}` : model.nama;
}

function namaPendek(model: { nama: string; varian: string | null }): string {
  const dasar = model.nama.replace(/^VinFast\s+/i, "");
  return model.varian ? `${dasar} ${model.varian}` : dasar;
}

/** Pecah penjelasan LLM menjadi maksimal 3 poin kuat (baris bullet atau kalimat). */
function pecahAlasan(alasan: string): string[] {
  const bersihkan = (s: string) =>
    s
      .replace(/^[\s\-*•]+/, "")
      .replace(/^\d+[.)]\s*/, "")
      .trim();
  const baris = alasan
    .split(/\r?\n/)
    .map(bersihkan)
    .filter(Boolean);
  if (baris.length > 1) return baris.slice(0, 3);

  const kalimat = alasan
    .split(/(?<=[.!?])\s+/)
    .map(bersihkan)
    .filter(Boolean);
  return (kalimat.length > 0 ? kalimat : [bersihkan(alasan)]).filter(Boolean).slice(0, 3);
}

/** Poin kuat ringkas dari data perhitungan (fallback template, tanpa kalimat bertele-tele). */
function poinDariFaktor(
  item: RecommendationResultItem,
  input: RecommendationResponse["input"],
): string[] {
  const { model, flags, perhitungan } = item;
  const poin: string[] = [];

  if (model.jarak_tempuh_km === null) {
    poin.push("Data jarak tempuh belum tersedia.");
  } else if (flags.includes(FLAG_PERLU_CHARGING)) {
    poin.push(
      `Jarak tempuh ${model.jarak_tempuh_km} km NEDC belum cukup untuk ${input.jarak_harian_km} km/hari.`,
    );
  } else {
    poin.push(
      `Jarak tempuh ${model.jarak_tempuh_km} km NEDC cukup untuk ${input.jarak_harian_km} km/hari.`,
    );
  }

  if (model.kursi === null) {
    poin.push("Data jumlah kursi belum tersedia.");
  } else if (model.kursi >= input.penumpang) {
    poin.push(`${model.kursi} kursi sesuai untuk ${input.penumpang} penumpang.`);
  } else if (flags.includes(FLAG_KURSI_KURANG_1)) {
    poin.push(`${model.kursi} kursi kurang 1 dari ${input.penumpang} penumpang.`);
  } else {
    poin.push(`${model.kursi} kursi tidak cukup untuk ${input.penumpang} penumpang.`);
  }

  if (perhitungan.jam_isi !== null && perhitungan.daya_efektif_kw !== null) {
    poin.push(
      `Estimasi pengisian di rumah ±${formatDesimal(perhitungan.jam_isi)} jam dengan daya efektif ${formatDesimal(perhitungan.daya_efektif_kw, 2)} kW.`,
    );
  } else {
    poin.push("Data daya AC belum tersedia; skor daya dinilai netral.");
  }

  return poin.slice(0, 3);
}

function Chevron({ arah }: { arah: "kiri" | "kanan" }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="h-5 w-5">
      <path
        d={arah === "kiri" ? "M12.5 4.5 7 10l5.5 5.5" : "M7.5 4.5 13 10l-5.5 5.5"}
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function RecommendationCard({
  item,
  input,
  utama = false,
}: {
  item: RecommendationResultItem;
  input: RecommendationResponse["input"];
  utama?: boolean;
}) {
  const { model, perhitungan } = item;
  const harga = model.harga_otr !== null ? formatRupiah(model.harga_otr) : "Harga belum tersedia";
  const alasan =
    item.sumber_alasan === "llm" && item.alasan.trim()
      ? pecahAlasan(item.alasan)
      : poinDariFaktor(item, input);
  const estimasiIsi =
    perhitungan.jam_isi !== null
      ? `± ${formatDesimal(perhitungan.jam_isi)} jam`
      : "data belum tersedia";

  return (
    <article
      className={`relative flex h-full flex-col rounded-2xl bg-white px-5 pb-5 pt-28 ${
        utama
          ? "border-2 border-[#1d4ed8] shadow-[0_0_0_4px_rgba(29,78,216,0.15),0_0_28px_rgba(29,78,216,0.45)]"
          : "border border-zinc-200 shadow-sm"
      }`}
    >
      <div className="pointer-events-none absolute -top-9 left-1/2 flex h-36 w-[86%] -translate-x-1/2 items-center justify-center">
        <ModelImage
          src={modelImageSrc(model)}
          alt={`${namaLengkap(model)} — foto resmi VinFast`}
          className="h-full w-full object-contain drop-shadow-sm"
        />
      </div>

      <h3 className="text-2xl font-bold leading-tight tracking-tight text-ink">
        {namaLengkap(model)}
      </h3>
      <p className="mt-1 text-2xl font-bold tabular-nums tracking-tight text-ink">{harga}</p>
      <p className="mt-0.5 text-xs leading-5 text-zinc-500">
        OTR indikatif Jakarta · harga dapat berubah · diambil{" "}
        {formatTanggalPanjang(model.diambil_pada)}
        {model.sumber_url ? (
          <>
            {" · "}
            <a
              href={model.sumber_url}
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-2 hover:text-blue-700"
            >
              Sumber
            </a>
          </>
        ) : null}
      </p>

      <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Spesifikasi singkat">
        <li className="rounded-full bg-ink px-2.5 py-1 text-xs font-medium text-white">
          {model.standar_jarak || "NEDC"}
        </li>
        <li className="rounded-full bg-zinc-100 px-2.5 py-1 text-xs font-medium text-zinc-700">
          {model.jarak_tempuh_km !== null ? `${model.jarak_tempuh_km} km` : "Jarak belum tersedia"}
        </li>
        <li className="rounded-full bg-zinc-100 px-2.5 py-1 text-xs font-medium text-zinc-700">
          {model.kursi !== null ? `${model.kursi} kursi` : "Kursi belum tersedia"}
        </li>
        <li className="rounded-full bg-zinc-100 px-2.5 py-1 text-xs font-medium text-zinc-700">
          {model.baterai_kwh !== null ? `${formatDesimal(model.baterai_kwh, 1)} kWh` : "Baterai belum tersedia"}
        </li>
      </ul>

      <dl className="mt-5 grid grid-cols-2 gap-4">
        <div>
          <dd className="text-3xl font-bold leading-none tabular-nums text-blue-700">
            <CountUp value={item.skor_total} format="decimal2" id={`skor-${item.model.id}`} />
          </dd>
          <dt className="mt-1.5 text-xs text-zinc-500">Skor kecocokan</dt>
        </div>
        <div>
          <dd className="text-2xl font-bold leading-none tabular-nums text-ink">
            {estimasiIsi}
          </dd>
          <dt className="mt-1.5 text-xs text-zinc-500">Estimasi pengisian di rumah</dt>
        </div>
      </dl>

      {item.flags.length > 0 ? (
        <ul className="mt-4 space-y-1" aria-label="Peringatan">
          {item.flags.map((flag) => (
            <li key={flag} className="flex items-start gap-2 text-sm text-amber-700">
              <span
                aria-hidden="true"
                className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-600"
              />
              <span>
                <span className="font-medium">Perhatian:</span> {flag}
              </span>
            </li>
          ))}
        </ul>
      ) : null}

      <ul className="mt-4 space-y-2" aria-label="Alasan rekomendasi">
        {alasan.map((poin, i) => (
          <li key={i} className="flex items-start gap-2 text-sm leading-6 text-zinc-700">
            <span
              aria-hidden="true"
              className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-700"
            />
            <span>{poin}</span>
          </li>
        ))}
      </ul>
      <div className="mt-auto grid grid-cols-2 gap-2 border-t border-zinc-200 pt-4">
        <Link
          href={`/booking?model=${encodeURIComponent(model.id)}`}
          className="vf-btn vf-btn-primary !px-2.5 !text-[13px]"
        >
          Booking test drive
        </Link>
        <Link
          href={`/simulasi-biaya?model=${encodeURIComponent(model.id)}`}
          className="vf-btn vf-btn-outline !px-2.5 !text-[13px]"
        >
          Simulasi biaya
        </Link>
      </div>
    </article>
  );
}

/**
 * Section utama halaman pembeli: pilihan model → form → hasil, semuanya
 * berlangsung di dalam satu section pada halaman yang sama.
 */
export function RecommendationClient({ models }: { models: ShowcaseModel[] }) {
  const [tahap, setTahap] = useState<Tahap>("pilih");
  const [arah, setArah] = useState<Arah>("maju");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [slideDir, setSlideDir] = useState<"kanan" | "kiri">("kanan");
  const tabListRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const indicatorRef = useRef<HTMLSpanElement>(null);

  // Indikator pil tab model meluncur ke posisi tab aktif (hanya geser, tanpa state).
  useEffect(() => {
    const btn = tabRefs.current[selectedIndex];
    const indicator = indicatorRef.current;
    if (!btn || !indicator) return;
    const perbarui = () => {
      indicator.style.width = `${btn.offsetWidth}px`;
      indicator.style.transform = `translateX(${btn.offsetLeft}px)`;
    };
    perbarui();
    const kurangiGerak = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    btn.scrollIntoView({
      inline: "nearest",
      block: "nearest",
      behavior: kurangiGerak ? "auto" : "smooth",
    });
    window.addEventListener("resize", perbarui);
    return () => window.removeEventListener("resize", perbarui);
  }, [selectedIndex, models.length]);

  const [budgetDigits, setBudgetDigits] = useState("450000000");
  const [jarak, setJarak] = useState("40");
  const [penumpang, setPenumpang] = useState("5");
  const [daya, setDaya] = useState("2200");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RecommendationResponse | null>(null);

  const budget = budgetDigits ? Number(budgetDigits) : 0;
  const selectedModel = models[selectedIndex] ?? models[0] ?? null;
  const punyaBanyakModel = models.length > 1;
  // Progres perpindahan tahap: pilih model → form → hasil (hanya garis, tanpa angka/teks).
  const persenLangkah = tahap === "pilih" ? 100 / 3 : tahap === "form" ? 200 / 3 : 100;

  function pindah(target: Tahap) {
    setArah(
      target === "pilih" || (tahap === "hasil" && target === "form") ? "mundur" : "maju",
    );
    setError(null);
    setTahap(target);
  }

  function pilihModel(index: number) {
    if (index === selectedIndex) return;
    setSlideDir(index > selectedIndex ? "kanan" : "kiri");
    setSelectedIndex(index);
  }

  function geserModel(step: number) {
    if (models.length === 0) return;
    setSlideDir(step > 0 ? "kanan" : "kiri");
    setSelectedIndex((prev) => (prev + step + models.length) % models.length);
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    if (!budget || budget <= 0) {
      setError("Masukkan budget dalam rupiah (angka bulat lebih dari 0).");
      return;
    }
    const jarakNum = Number(jarak);
    if (!Number.isInteger(jarakNum) || jarakNum <= 0) {
      setError("Jarak harian harus bilangan bulat km lebih dari 0.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/recommendations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          budget,
          jarak_harian_km: jarakNum,
          penumpang: Number(penumpang),
          daya_rumah_va: Number(daya),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as Partial<RecommendationResponse> & {
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error ?? "Gagal menghitung rekomendasi.");
      }
      setResult(data as RecommendationResponse);
      setArah("maju");
      setTahap("hasil");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menghitung rekomendasi.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div
        role="progressbar"
        aria-label="Progres rekomendasi mobil"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(persenLangkah)}
        className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-200"
      >
        <div
          className="h-full rounded-full bg-blue-700 transition-[width] duration-300 ease-out"
          style={{ width: `${persenLangkah}%` }}
        />
      </div>

      {tahap === "pilih" ? (
        <div
          key="pilih"
          className={arah === "maju" ? "vf-step-forward" : "vf-step-back"}
        >
          {models.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-zinc-300 bg-white px-4 py-12 text-center text-sm text-zinc-500">
              Data model belum tersedia. Konfigurasikan Supabase dan jalankan seed.
            </div>
          ) : (
            <>
              <div className="mt-5 flex justify-center">
                <div
                  ref={tabListRef}
                  role="tablist"
                  aria-label="Pilih model VinFast"
                  className="relative flex max-w-full gap-1 overflow-x-auto rounded-full border border-zinc-200 bg-zinc-100 p-1"
                >
                  <span
                    ref={indicatorRef}
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-1 left-0 top-1 w-0 rounded-full bg-white shadow-sm transition-[transform,width] duration-300 ease-out"
                  />
                  {models.map((m, index) => {
                    const active = index === selectedIndex;
                    return (
                      <button
                        key={m.id}
                        ref={(el) => {
                          tabRefs.current[index] = el;
                        }}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => pilihModel(index)}
                        className={
                          active
                            ? "relative z-10 min-h-[44px] shrink-0 rounded-full px-4 text-sm font-semibold text-ink"
                            : "relative z-10 min-h-[44px] shrink-0 rounded-full px-4 text-sm font-medium text-zinc-500 transition-colors hover:text-ink"
                        }
                      >
                        {namaPendek(m)}
                      </button>
                    );
                  })}
                </div>
              </div>

              {selectedModel ? (
                <>
                  <div className="relative mt-4 flex items-center justify-center px-10 py-2 sm:px-16">
                    {punyaBanyakModel ? (
                      <button
                        type="button"
                        onClick={() => geserModel(-1)}
                        aria-label="Model sebelumnya"
                        className="absolute left-0 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-zinc-200 bg-white text-ink transition-colors hover:bg-zinc-50"
                      >
                        <Chevron arah="kiri" />
                      </button>
                    ) : null}

                    <div
                      key={selectedModel.id}
                      className={`flex w-full justify-center ${
                        slideDir === "kanan" ? "vf-car-slide-right" : "vf-car-slide-left"
                      }`}
                    >
                      <ModelImage
                        src={modelImageSrc(selectedModel)}
                        alt={`${namaLengkap(selectedModel)} — foto resmi VinFast`}
                        className="mx-auto h-48 w-full max-w-2xl object-contain sm:h-72"
                      />
                    </div>

                    {punyaBanyakModel ? (
                      <button
                        type="button"
                        onClick={() => geserModel(1)}
                        aria-label="Model berikutnya"
                        className="absolute right-0 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-zinc-200 bg-white text-ink transition-colors hover:bg-zinc-50"
                      >
                        <Chevron arah="kanan" />
                      </button>
                    ) : null}
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-4 text-center">
                    <div>
                      <p className="text-lg font-bold tabular-nums text-ink sm:text-2xl">
                        <CountUp
                          value={selectedModel.harga_otr}
                          format="rupiah"
                          id={`${selectedModel.id}-harga`}
                        />
                      </p>
                      <p className="mt-1 text-xs text-zinc-500">Harga OTR indikatif</p>
                    </div>
                    <div>
                      <p className="text-lg font-bold tabular-nums text-ink sm:text-2xl">
                        <CountUp
                          value={selectedModel.jarak_tempuh_km}
                          format="integer"
                          id={`${selectedModel.id}-jarak`}
                        />
                        <span className="ml-1 text-sm font-medium text-zinc-500">km</span>
                      </p>
                      <p className="mt-1 text-xs text-zinc-500">
                        Jarak tempuh {selectedModel.standar_jarak || "NEDC"}
                      </p>
                    </div>
                    <div>
                      <p className="text-lg font-bold tabular-nums text-ink sm:text-2xl">
                        <CountUp
                          value={selectedModel.baterai_kwh}
                          format="decimal1"
                          id={`${selectedModel.id}-baterai`}
                        />
                        <span className="ml-1 text-sm font-medium text-zinc-500">kWh</span>
                      </p>
                      <p className="mt-1 text-xs text-zinc-500">Kapasitas baterai</p>
                    </div>
                  </div>
                </>
              ) : null}

              <div className="mt-6 flex justify-center">
                <button
                  type="button"
                  onClick={() => pindah("form")}
                  className="vf-btn vf-btn-primary"
                >
                  Rekomendasi Mobil
                </button>
              </div>
            </>
          )}
        </div>
      ) : null}

      {tahap === "form" ? (
        <div
          key="form"
          className={arah === "maju" ? "vf-step-forward" : "vf-step-back"}
        >
          <button
            type="button"
            onClick={() => pindah("pilih")}
            className="inline-flex min-h-[44px] items-center text-sm font-medium text-zinc-600 underline-offset-4 hover:text-ink hover:underline"
          >
            ← Kembali
          </button>

          <section id="form-rekomendasi" className="vf-card mt-3 p-5">
            <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2" noValidate>
              <div className="sm:col-span-2">
                <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                  <label htmlFor="budget" className="text-sm font-medium text-ink">
                    Budget <span className="text-red-700">*</span>
                  </label>
                  <output
                    htmlFor="budget"
                    className="text-lg font-bold tracking-tight text-[#1d4ed8] tabular-nums"
                  >
                    {formatRupiah(budget)}
                  </output>
                </div>
                <input
                  id="budget"
                  name="budget"
                  type="range"
                  min={100000000}
                  max={1000000000}
                  step={5000000}
                  value={budget}
                  onChange={(e) => setBudgetDigits(e.target.value)}
                  disabled={loading}
                  className="h-2 w-full cursor-pointer appearance-none rounded-full bg-zinc-200 accent-[#1d4ed8] disabled:cursor-not-allowed disabled:opacity-60"
                  aria-valuetext={formatRupiah(budget)}
                />
                <div className="mt-1 flex justify-between text-xs text-zinc-500 tabular-nums">
                  <span>{formatRupiah(100000000)}</span>
                  <span>{formatRupiah(1000000000)}</span>
                </div>
              </div>

              <div>
                <label htmlFor="jarak" className="mb-1.5 block text-sm font-medium text-ink">
                  Jarak harian (km) <span className="text-red-700">*</span>
                </label>
                <input
                  id="jarak"
                  name="jarak_harian_km"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={2000}
                  step={1}
                  value={jarak}
                  onChange={(e) => setJarak(e.target.value)}
                  disabled={loading}
                  className="vf-input"
                />
                <p className="mt-1 text-xs text-zinc-500">Perkiraan pemakaian rata-rata per hari.</p>
              </div>

              <div>
                <label htmlFor="penumpang" className="mb-1.5 block text-sm font-medium text-ink">
                  Jumlah penumpang <span className="text-red-700">*</span>
                </label>
                <select
                  id="penumpang"
                  name="penumpang"
                  value={penumpang}
                  onChange={(e) => setPenumpang(e.target.value)}
                  disabled={loading}
                  className="vf-input"
                >
                  {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                    <option key={n} value={n}>
                      {n} orang
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-xs text-zinc-500">Termasuk pengemudi.</p>
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="daya" className="mb-1.5 block text-sm font-medium text-ink">
                  Daya listrik rumah (VA) <span className="text-red-700">*</span>
                </label>
                <select
                  id="daya"
                  name="daya_rumah_va"
                  value={daya}
                  onChange={(e) => setDaya(e.target.value)}
                  disabled={loading}
                  className="vf-input"
                >
                  {DAYA_RUMAH_VA_OPTIONS.map((va) => (
                    <option key={va} value={va}>
                      {va.toLocaleString("id-ID")} VA
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-xs text-zinc-500">
                  Dipakai untuk memperkirakan lama pengisian di rumah (asumsi beban kontinu 80%).
                </p>
              </div>

              {error ? (
                <p
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 sm:col-span-2"
                >
                  {error}
                </p>
              ) : null}

              <div className="sm:col-span-2">
                <button
                  type="submit"
                  disabled={loading}
                  className="vf-btn vf-btn-primary w-full disabled:cursor-not-allowed sm:w-auto"
                >
                  {loading ? "Menghitung…" : "Lihat rekomendasi"}
                </button>
              </div>
            </form>
          </section>

          {loading ? (
            <div role="status" aria-live="polite" className="mt-4 space-y-3">
              <p className="text-sm font-medium text-blue-700">
                Menghitung skor dan menyusun alasan…
              </p>
              {[1, 2].map((n) => (
                <div key={n} className="vf-card h-36 animate-pulse bg-zinc-50" />
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {tahap === "hasil" && result ? (
        <div
          key="hasil"
          className={arah === "maju" ? "vf-step-forward" : "vf-step-back"}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => pindah("form")}
              className="inline-flex min-h-[44px] items-center text-sm font-medium text-zinc-600 underline-offset-4 hover:text-ink hover:underline"
            >
              ← Ubah kebutuhan
            </button>
            <h2 className="w-full text-center text-2xl font-bold tracking-tight text-ink sm:w-auto sm:text-3xl">
              Hasil Rekomendasi
            </h2>
            <span className="hidden w-32 sm:block" aria-hidden="true" />
          </div>

          <div aria-live="polite" className="mt-4 space-y-4">
            {result.warning ? (
              <p
                role="status"
                className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"
              >
                {result.warning}
              </p>
            ) : null}

            {result.status === "tidak_ada_model" ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-5">
                <h3 className="text-base font-semibold text-amber-800">
                  Belum ada model yang sesuai budget
                </h3>
                <p className="mt-2 text-sm leading-6 text-amber-800">{result.pesan}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => pindah("form")}
                    className="vf-btn vf-btn-outline"
                  >
                    Ubah budget
                  </button>
                  <button
                    type="button"
                    onClick={() => window.dispatchEvent(new Event(CHAT_OPEN_EVENT))}
                    className="vf-btn vf-btn-primary"
                  >
                    Tanya chatbot
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div
                  className={
                    result.items.length === 1
                      ? "mx-auto grid max-w-md gap-6 pt-4"
                      : result.items.length === 2
                        ? "mt-8 grid gap-6 md:grid-cols-2"
                        : "mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
                  }
                >
                  {result.items.map((item, index) => (
                    <RecommendationCard
                      key={item.model.id}
                      item={item}
                      input={result.input}
                      utama={index === 0}
                    />
                  ))}
                </div>

              </>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export { DISCLAIMER_REKOMENDASI };
