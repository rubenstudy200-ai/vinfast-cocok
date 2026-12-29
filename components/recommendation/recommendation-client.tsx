"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { ModelImage } from "@/components/media/model-image";
import { DAYA_RUMAH_VA_OPTIONS, SCORE_WEIGHTS } from "@/lib/scoring/constants";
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

const inputClass =
  "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100";

function namaLengkap(item: RecommendationResultItem): string {
  const { nama, varian } = item.model;
  return varian ? `${nama} ${varian}` : nama;
}

function FactorBar({ label, bobot, skor }: { label: string; bobot: number; skor: number }) {
  const lebar = Math.max(0, Math.min(100, skor));
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="font-medium text-zinc-700 dark:text-zinc-300">
          {label} <span className="font-normal text-zinc-500">({Math.round(bobot * 100)}%)</span>
        </span>
        <span className="font-semibold text-zinc-900 dark:text-zinc-100">{skor}/100</span>
      </div>
      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
        <div
          className="h-full rounded-full bg-emerald-600"
          style={{ width: `${lebar}%` }}
        />
      </div>
    </div>
  );
}

function RecommendationCard({ item }: { item: RecommendationResultItem }) {
  const { model, perhitungan } = item;
  const harga = model.harga_otr !== null ? formatRupiah(model.harga_otr) : "Harga belum tersedia";
  const range =
    model.jarak_tempuh_km !== null
      ? `${model.jarak_tempuh_km} km ${model.standar_jarak ?? "NEDC"}`
      : "data belum tersedia";
  const kursi = model.kursi !== null ? `${model.kursi} kursi` : "data belum tersedia";
  const baterai =
    model.baterai_kwh !== null ? `${formatDesimal(model.baterai_kwh, 2)} kWh` : "data belum tersedia";
  const dayaAc =
    model.daya_ac_kw !== null ? `${formatDesimal(model.daya_ac_kw, 2)} kW` : "data belum tersedia";
  const estimasiIsi =
    perhitungan.jam_isi !== null
      ? `± ${formatDesimal(perhitungan.jam_isi)} jam`
      : "data belum tersedia";

  return (
    <article className="overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
      <div className="relative aspect-[16/7] w-full bg-[#e9ebe6]">
        <ModelImage
          src={modelImageSrc(model)}
          alt={`${namaLengkap(item)} — foto resmi VinFast`}
          className="h-full w-full object-contain p-4 sm:p-6"
        />
        <span className="absolute left-4 top-4 rounded-sm bg-ink/90 px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-white">
          {item.model.standar_jarak ?? "NEDC"}
        </span>
      </div>
      <div className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <span className="inline-block rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
            #{item.rank} Rekomendasi
          </span>
          <h3 className="mt-2 text-lg font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            {namaLengkap(item)}
          </h3>
          <p className="mt-0.5 text-sm font-medium text-zinc-700 dark:text-zinc-300">{harga}</p>
          <p className="mt-0.5 text-xs leading-5 text-zinc-500">
            Harga OTR indikatif Jakarta · harga dapat berubah · diambil{" "}
            {formatTanggalPanjang(model.diambil_pada)}
            {model.sumber_url ? (
              <>
                {" · "}
                <a
                  href={model.sumber_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline underline-offset-2 hover:text-emerald-700 dark:hover:text-emerald-400"
                >
                  Sumber resmi
                </a>
              </>
            ) : null}
          </p>
        </div>
        <div className="shrink-0 rounded-xl bg-emerald-50 px-3 py-2 text-center dark:bg-emerald-950">
          <p className="text-[11px] font-medium uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
            Skor total
          </p>
          <p className="text-2xl font-semibold tabular-nums text-emerald-800 dark:text-emerald-300">
            {formatDesimal(item.skor_total, 2)}
          </p>
          <p className="text-[11px] text-emerald-700/80 dark:text-emerald-400/80">dari 100</p>
        </div>
      </div>

      {item.flags.length > 0 ? (
        <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Catatan kekurangan">
          {item.flags.map((flag) => (
            <li
              key={flag}
              className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-950 dark:text-amber-300"
            >
              {flag}
            </li>
          ))}
        </ul>
      ) : null}

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div className="space-y-3 rounded-xl bg-zinc-50 p-3 dark:bg-zinc-950/60">
          <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
            Rincian skor faktor
          </p>
          <FactorBar label="Budget" bobot={SCORE_WEIGHTS.budget} skor={item.skor_budget} />
          <FactorBar label="Jarak harian" bobot={SCORE_WEIGHTS.jarak} skor={item.skor_jarak} />
          <FactorBar label="Penumpang" bobot={SCORE_WEIGHTS.penumpang} skor={item.skor_penumpang} />
          <FactorBar
            label="Daya listrik rumah"
            bobot={SCORE_WEIGHTS.daya}
            skor={item.skor_daya}
          />
        </div>

        <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
          <div>
            <dt className="text-xs text-zinc-500">Jarak tempuh</dt>
            <dd className="font-medium text-zinc-800 dark:text-zinc-200">{range}</dd>
          </div>
          <div>
            <dt className="text-xs text-zinc-500">Kapasitas</dt>
            <dd className="font-medium text-zinc-800 dark:text-zinc-200">{kursi}</dd>
          </div>
          <div>
            <dt className="text-xs text-zinc-500">Baterai</dt>
            <dd className="font-medium text-zinc-800 dark:text-zinc-200">{baterai}</dd>
          </div>
          <div>
            <dt className="text-xs text-zinc-500">Daya AC</dt>
            <dd className="font-medium text-zinc-800 dark:text-zinc-200">{dayaAc}</dd>
          </div>
          <div className="col-span-2">
            <dt className="text-xs text-zinc-500">Estimasi pengisian di rumah</dt>
            <dd className="font-medium text-zinc-800 dark:text-zinc-200">
              {estimasiIsi}
              {perhitungan.daya_efektif_kw !== null ? (
                <span className="font-normal text-zinc-500">
                  {" "}
                  (daya efektif {formatDesimal(perhitungan.daya_efektif_kw, 2)} kW)
                </span>
              ) : null}
            </dd>
          </div>
        </dl>
      </div>

      <div className="mt-4 rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950/60">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
            Mengapa model ini?
          </p>
          <span
            className={
              item.sumber_alasan === "llm"
                ? "rounded-full bg-sky-100 px-2 py-0.5 text-[11px] font-medium text-sky-800 dark:bg-sky-950 dark:text-sky-300"
                : "rounded-full bg-zinc-200 px-2 py-0.5 text-[11px] font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
            }
          >
            {item.sumber_alasan === "llm"
              ? "Penjelasan AI"
              : "Alasan template (fallback aturan)"}
          </span>
        </div>
        <p className="mt-2 text-sm leading-6 text-zinc-700 dark:text-zinc-300">{item.alasan}</p>
        {item.sumber_alasan === "llm" ? (
          <p className="mt-2 text-[11px] text-zinc-500">
            Penjelasan AI dapat salah; skor dan urutan tetap dihitung aturan. Konfirmasi ke
            sales sebelum keputusan pembelian.
          </p>
        ) : null}
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <Link
          href={`/booking?model=${encodeURIComponent(model.id)}`}
          className="rounded-lg bg-emerald-700 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-emerald-800"
        >
          Booking test drive
        </Link>
        <Link
          href="/chat"
          className="rounded-lg border border-emerald-600 px-3.5 py-2 text-sm font-semibold text-emerald-700 transition hover:bg-emerald-50 dark:border-emerald-500 dark:text-emerald-400 dark:hover:bg-emerald-950"
        >
          Tanya chatbot
        </Link>
      </div>
      </div>
    </article>
  );
}

export function RecommendationClient() {
  const [budgetDigits, setBudgetDigits] = useState("");
  const [jarak, setJarak] = useState("40");
  const [penumpang, setPenumpang] = useState("5");
  const [daya, setDaya] = useState("2200");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RecommendationResponse | null>(null);

  const budget = budgetDigits ? Number(budgetDigits) : 0;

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
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menghitung rekomendasi.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <section
        id="form-rekomendasi"
        className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
      >
        <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
          Profil kebutuhan Anda
        </h2>
        <p className="mt-1 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
          Isi empat input berikut. Skor dihitung langsung oleh aturan berbobot; LLM hanya
          menyusun penjelasan.
        </p>

        <form onSubmit={handleSubmit} className="mt-4 grid gap-4 sm:grid-cols-2" noValidate>
          <div className="sm:col-span-2">
            <label htmlFor="budget" className="mb-1 block text-sm font-medium text-zinc-800 dark:text-zinc-200">
              Budget (Rp) <span className="text-red-600">*</span>
            </label>
            <input
              id="budget"
              name="budget"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              value={budgetDigits}
              onChange={(e) => setBudgetDigits(e.target.value.replace(/\D/g, "").slice(0, 12))}
              placeholder="Contoh: 450000000"
              disabled={loading}
              className={inputClass}
              aria-describedby="budget-hint"
            />
            <p id="budget-hint" className="mt-1 text-xs text-zinc-500">
              {budget > 0
                ? `Terbaca: ${formatRupiah(budget)}`
                : "Tulis angka tanpa titik/koma, mis. 450000000 untuk Rp 450.000.000."}
            </p>
          </div>

          <div>
            <label htmlFor="jarak" className="mb-1 block text-sm font-medium text-zinc-800 dark:text-zinc-200">
              Jarak harian (km) <span className="text-red-600">*</span>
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
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="penumpang" className="mb-1 block text-sm font-medium text-zinc-800 dark:text-zinc-200">
              Jumlah penumpang <span className="text-red-600">*</span>
            </label>
            <select
              id="penumpang"
              name="penumpang"
              value={penumpang}
              onChange={(e) => setPenumpang(e.target.value)}
              disabled={loading}
              className={inputClass}
            >
              {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                <option key={n} value={n}>
                  {n} orang
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="daya" className="mb-1 block text-sm font-medium text-zinc-800 dark:text-zinc-200">
              Daya listrik rumah (VA) <span className="text-red-600">*</span>
            </label>
            <select
              id="daya"
              name="daya_rumah_va"
              value={daya}
              onChange={(e) => setDaya(e.target.value)}
              disabled={loading}
              className={inputClass}
            >
              {DAYA_RUMAH_VA_OPTIONS.map((va) => (
                <option key={va} value={va}>
                  {va.toLocaleString("id-ID")} VA
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs leading-5 text-zinc-500">
              Asumsi daya usable = VA × 0,8 ÷ 1000 (faktor daya 1, beban kontinu 80%). Faktor
              daya listrik dinilai netral (50) bila data daya AC model belum tersedia.
            </p>
          </div>

          {error ? (
            <p
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 sm:col-span-2 dark:border-red-900 dark:bg-red-950 dark:text-red-300"
            >
              {error}
            </p>
          ) : null}

          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
            >
              {loading ? "Menghitung skor & menyusun penjelasan…" : "Hitung rekomendasi"}
            </button>
          </div>
        </form>
      </section>

      {loading ? (
        <p
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300"
        >
          Skor sedang dihitung dan penjelasan AI sedang disusun (maksimal ± 8 detik). Bila AI
          tidak merespons, alasan template akan ditampilkan.
        </p>
      ) : null}

      {result && !loading ? (
        <section aria-live="polite" className="space-y-4">
          {result.warning ? (
            <p
              role="status"
              className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-300"
            >
              {result.warning}
            </p>
          ) : null}

          {result.status === "tidak_ada_model" ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 dark:border-amber-900 dark:bg-amber-950/60">
              <h2 className="text-base font-semibold text-amber-900 dark:text-amber-200">
                Belum ada model yang sesuai budget
              </h2>
              <p className="mt-2 text-sm leading-6 text-amber-800 dark:text-amber-300">
                {result.pesan}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <a
                  href="#form-rekomendasi"
                  className="rounded-lg border border-amber-600 px-3.5 py-2 text-sm font-semibold text-amber-900 transition hover:bg-amber-100 dark:border-amber-500 dark:text-amber-200 dark:hover:bg-amber-950"
                >
                  Ubah budget
                </a>
                <Link
                  href="/chat"
                  className="rounded-lg bg-emerald-700 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-emerald-800"
                >
                  Tanya chatbot / sales
                </Link>
              </div>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h2 className="text-lg font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
                    Rekomendasi untuk budget {formatRupiah(result.input.budget)}
                  </h2>
                  <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
                    {result.input.jarak_harian_km} km/hari · {result.input.penumpang} penumpang ·{" "}
                    {result.input.daya_rumah_va.toLocaleString("id-ID")} VA
                  </p>
                </div>
                <p className="text-xs text-zinc-500">
                  {result.saved ? "Hasil tersimpan." : "Hasil belum tersimpan."}
                </p>
              </div>

              <div className="space-y-4">
                {result.items.map((item) => (
                  <RecommendationCard key={item.model.id} item={item} />
                ))}
              </div>

              <p className="text-xs leading-5 text-zinc-500">
                Skor total = 0,35 × budget + 0,25 × jarak + 0,25 × penumpang + 0,15 × daya.
                Data daya AC yang belum tersedia di sumber resmi diberi skor netral 50 dan
                ditandai &ldquo;data belum tersedia&rdquo;. Harga adalah OTR indikatif Jakarta
                dan dapat berubah.
              </p>
            </>
          )}
        </section>
      ) : null}
    </div>
  );
}

export { DISCLAIMER_REKOMENDASI };
