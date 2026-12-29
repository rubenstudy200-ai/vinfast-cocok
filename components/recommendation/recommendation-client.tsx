"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { ModelImage } from "@/components/media/model-image";
import { CHAT_OPEN_EVENT } from "@/lib/chat-event";
import { DAYA_RUMAH_VA_OPTIONS } from "@/lib/scoring/constants";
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

function namaLengkap(item: RecommendationResultItem): string {
  const { nama, varian } = item.model;
  return varian ? `${nama} ${varian}` : nama;
}

/** Pecah penjelasan menjadi maksimal 3 poin alasan (presentasi UI, bukan logika baru). */
function pecahAlasan(alasan: string): string[] {
  const parts = alasan
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  return (parts.length > 0 ? parts : [alasan]).slice(0, 3);
}

function RecommendationCard({ item, rank }: { item: RecommendationResultItem; rank: number }) {
  const { model } = item;
  const harga = model.harga_otr !== null ? formatRupiah(model.harga_otr) : "Harga belum tersedia";
  const alasan = pecahAlasan(item.alasan);

  return (
    <article className="vf-card overflow-hidden">
      <div className="grid sm:grid-cols-[200px_1fr]">
        <div className="flex items-center justify-center bg-zinc-100 p-4 sm:min-h-[200px]">
          <ModelImage
            src={modelImageSrc(model)}
            alt={`${namaLengkap(item)} — foto resmi VinFast`}
            className="h-36 w-full object-contain sm:h-40"
          />
        </div>

        <div className="p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-medium text-zinc-500">Pilihan {rank}</p>
              <h3 className="mt-1 text-xl font-bold tracking-tight text-ink">
                {namaLengkap(item)}
              </h3>
              <p className="mt-2 text-2xl font-bold tabular-nums tracking-tight text-ink">
                {harga}
              </p>
              <p className="mt-1 text-xs leading-5 text-zinc-500">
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
            </div>
            <div className="shrink-0 text-right">
              <p className="text-3xl font-bold leading-none tabular-nums text-blue-700">
                {formatDesimal(item.skor_total, 2)}
              </p>
              <p className="mt-1 text-xs text-zinc-500">skor dari 100</p>
            </div>
          </div>

          {item.flags.length > 0 ? (
            <ul className="mt-4 space-y-1" aria-label="Peringatan">
              {item.flags.map((flag) => (
                <li key={flag} className="flex items-start gap-2 text-sm text-amber-700">
                  <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-600" />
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
                <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-700" />
                <span>{poin}</span>
              </li>
            ))}
          </ul>

          <p className="mt-3 text-xs leading-5 text-zinc-500">
            {item.sumber_alasan === "llm"
              ? "Penjelasan disusun AI dari data perhitungan; dapat salah, konfirmasi ke sales."
              : "Alasan disusun dari data perhitungan aturan."}
          </p>

          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              href={`/booking?model=${encodeURIComponent(model.id)}`}
              className="vf-btn vf-btn-primary"
            >
              Booking test drive
            </Link>
            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event(CHAT_OPEN_EVENT))}
              className="vf-btn vf-btn-outline"
            >
              Tanya chatbot
            </button>
          </div>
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
    <div className="space-y-5">
      <section id="form-rekomendasi" className="vf-card p-5">
        <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2" noValidate>
          <div className="sm:col-span-2">
            <label htmlFor="budget" className="mb-1.5 block text-sm font-medium text-ink">
              Budget (Rp) <span className="text-red-700">*</span>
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
              className="vf-input"
              aria-describedby="budget-hint"
            />
            <p id="budget-hint" className="mt-1 text-xs text-zinc-500">
              {budget > 0
                ? `Terbaca: ${formatRupiah(budget)}`
                : "Tulis angka tanpa titik, mis. 450000000."}
            </p>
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
            <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 sm:col-span-2">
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
        <div role="status" aria-live="polite" className="space-y-3">
          <p className="text-sm font-medium text-blue-700">Menghitung skor dan menyusun alasan…</p>
          {[1, 2].map((n) => (
            <div key={n} className="vf-card h-36 animate-pulse bg-zinc-50" />
          ))}
        </div>
      ) : null}

      {result && !loading ? (
        <section aria-live="polite" className="space-y-4">
          {result.warning ? (
            <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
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
                <a href="#form-rekomendasi" className="vf-btn vf-btn-outline">
                  Ubah budget
                </a>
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
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-lg font-semibold text-ink">Hasil rekomendasi</h3>
                <p className="text-xs text-zinc-500">
                  {result.items.length} model · {result.saved ? "tersimpan" : "belum tersimpan"}
                </p>
              </div>

              <div className="space-y-4">
                {result.items.map((item, index) => (
                  <RecommendationCard key={item.model.id} item={item} rank={index + 1} />
                ))}
              </div>

              <p className="text-xs leading-5 text-zinc-500">
                {DISCLAIMER_REKOMENDASI} Harga OTR indikatif Jakarta dapat berubah.
              </p>
            </>
          )}
        </section>
      ) : null}
    </div>
  );
}

export { DISCLAIMER_REKOMENDASI };
