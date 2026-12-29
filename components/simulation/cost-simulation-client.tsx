"use client";

import { useState } from "react";
import {
  BIAYA_DEFAULTS,
  hitungBiayaKepemilikan,
  validasiBiayaInput,
  type BiayaInput,
} from "@/lib/simulation/cost";
import { formatDesimal, formatRupiah, formatTanggalPanjang } from "@/lib/utils/format";

export type SimulationModelOption = {
  id: string;
  nama: string;
  varian: string | null;
  baterai_kwh: number;
  jarak_tempuh_km: number;
  standar_jarak: string;
  diambil_pada: string | null;
  sumber_url: string | null;
};

const inputClass =
  "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100";

function namaLengkap(m: { nama: string; varian: string | null }): string {
  return m.varian ? `${m.nama} ${m.varian}` : m.nama;
}

export function CostSimulationClient({ models }: { models: SimulationModelOption[] }) {
  const [modelId, setModelId] = useState(models[0]?.id ?? "");
  const [kmPerHari, setKmPerHari] = useState("40");
  const [tarifListrik, setTarifListrik] = useState(String(BIAYA_DEFAULTS.tarifListrikPerKwh));
  const [hargaBensin, setHargaBensin] = useState(String(BIAYA_DEFAULTS.hargaBensinPerLiter));
  const [konsumsiBensin, setKonsumsiBensin] = useState(
    String(BIAYA_DEFAULTS.konsumsiBensinPer100Km),
  );
  const [servisEv, setServisEv] = useState(String(BIAYA_DEFAULTS.servisTahunanEv));
  const [servisBensin, setServisBensin] = useState(String(BIAYA_DEFAULTS.servisTahunanBensin));

  function resetAsumsi() {
    setTarifListrik(String(BIAYA_DEFAULTS.tarifListrikPerKwh));
    setHargaBensin(String(BIAYA_DEFAULTS.hargaBensinPerLiter));
    setKonsumsiBensin(String(BIAYA_DEFAULTS.konsumsiBensinPer100Km));
    setServisEv(String(BIAYA_DEFAULTS.servisTahunanEv));
    setServisBensin(String(BIAYA_DEFAULTS.servisTahunanBensin));
  }

  const model = models.find((m) => m.id === modelId) ?? models[0] ?? null;

  const input: BiayaInput | null = model
    ? {
        bateraiKwh: model.baterai_kwh,
        rangeKm: model.jarak_tempuh_km,
        kmPerHari: Number(kmPerHari),
        tarifListrikPerKwh: Number(tarifListrik),
        hargaBensinPerLiter: Number(hargaBensin),
        konsumsiBensinPer100Km: Number(konsumsiBensin),
        servisTahunanEv: Number(servisEv),
        servisTahunanBensin: Number(servisBensin),
      }
    : null;

  const validasiError = input ? validasiBiayaInput(input) : "Belum ada model aktif.";
  const hasil = input && validasiError === null ? hitungBiayaKepemilikan(input) : null;

  if (models.length === 0) {
    return (
      <p className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-300">
        Belum ada model aktif yang dapat disimulasikan saat ini.
      </p>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        {/* Input & asumsi */}
        <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Model &amp; asumsi
            </h2>
            <button
              type="button"
              onClick={resetAsumsi}
              className="rounded-lg border border-zinc-300 px-2.5 py-1 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              Reset asumsi
            </button>
          </div>

          <div className="mt-4 space-y-3">
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-zinc-800 dark:text-zinc-200">
                Model VinFast
              </span>
              <select
                value={model?.id ?? ""}
                onChange={(e) => setModelId(e.target.value)}
                className={inputClass}
              >
                {models.map((m) => (
                  <option key={m.id} value={m.id}>
                    {namaLengkap(m)} — {formatDesimal(m.baterai_kwh, 2)} kWh ·{" "}
                    {m.jarak_tempuh_km} km {m.standar_jarak}
                  </option>
                ))}
              </select>
              {model ? (
                <span className="mt-1 block text-[11px] leading-5 text-zinc-500">
                  Spesifikasi baterai &amp; jarak tempuh {model.jarak_tempuh_km} km (
                  {model.standar_jarak}) dari data resmi model
                  {model.diambil_pada
                    ? ` · diambil ${formatTanggalPanjang(model.diambil_pada)}`
                    : ""}
                  {model.sumber_url ? (
                    <>
                      {" · "}
                      <a
                        href={model.sumber_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline underline-offset-2"
                      >
                        sumber
                      </a>
                    </>
                  ) : null}
                  .
                </span>
              ) : null}
            </label>

            <label className="block">
              <span className="mb-1 block text-sm font-medium text-zinc-800 dark:text-zinc-200">
                Jarak tempuh harian (km)
              </span>
              <input
                type="number"
                inputMode="decimal"
                min={1}
                step="any"
                value={kmPerHari}
                onChange={(e) => setKmPerHari(e.target.value)}
                className={inputClass}
              />
            </label>
          </div>

          <div className="mt-5 border-t border-zinc-100 pt-4 dark:border-zinc-800">
            <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Asumsi yang dapat diubah{" "}
              <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                asumsi
              </span>
            </p>
            <p className="mt-1 text-xs leading-5 text-zinc-500">
              Nilai default adalah asumsi awal, bukan tarif/harga resmi. Ubah sesuai kondisi Anda.
              Faktor losses pengisian 10% (× 1,1) mengikuti rumus PRD.
            </p>

            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Tarif listrik (Rp/kWh)
                </span>
                <input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="any"
                  value={tarifListrik}
                  onChange={(e) => setTarifListrik(e.target.value)}
                  className={inputClass}
                />
                <span className="mt-1 block text-[11px] text-zinc-500">
                  Default Rp1.444,70/kWh (asumsi tarif PLN)
                </span>
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Harga bensin (Rp/liter)
                </span>
                <input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="any"
                  value={hargaBensin}
                  onChange={(e) => setHargaBensin(e.target.value)}
                  className={inputClass}
                />
                <span className="mt-1 block text-[11px] text-zinc-500">
                  Default Rp10.000/liter (asumsi)
                </span>
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Konsumsi bensin (L/100 km)
                </span>
                <input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="any"
                  value={konsumsiBensin}
                  onChange={(e) => setKonsumsiBensin(e.target.value)}
                  className={inputClass}
                />
                <span className="mt-1 block text-[11px] text-zinc-500">
                  Default 8 L/100 km (asumsi)
                </span>
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Servis tahunan EV (Rp)
                </span>
                <input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="any"
                  value={servisEv}
                  onChange={(e) => setServisEv(e.target.value)}
                  className={inputClass}
                />
                <span className="mt-1 block text-[11px] text-zinc-500">
                  Default Rp1.500.000/tahun (asumsi)
                </span>
              </label>
              <label className="block sm:col-span-2">
                <span className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Servis tahunan mobil bensin (Rp)
                </span>
                <input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="any"
                  value={servisBensin}
                  onChange={(e) => setServisBensin(e.target.value)}
                  className={inputClass}
                />
                <span className="mt-1 block text-[11px] text-zinc-500">
                  Default Rp3.500.000/tahun (asumsi)
                </span>
              </label>
            </div>
          </div>

          {validasiError ? (
            <p
              role="alert"
              className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300"
            >
              {validasiError}
            </p>
          ) : null}
        </section>

        {/* Hasil */}
        <section
          aria-live="polite"
          className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
        >
          <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            Perkiraan biaya kepemilikan
          </h2>
          {!hasil || !input ? (
            <p className="mt-3 text-sm text-zinc-500">
              Perbaiki input yang ditandai agar simulasi dapat dihitung.
            </p>
          ) : (
            <>
              <div
                className={
                  hasil.evLebihHemat
                    ? "mt-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900 dark:bg-emerald-950/60"
                    : "mt-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900 dark:bg-amber-950/60"
                }
              >
                <p className="text-xs font-medium uppercase tracking-wide text-zinc-600 dark:text-zinc-400">
                  {hasil.evLebihHemat
                    ? "Perkiraan penghematan EV selama 5 tahun"
                    : "Perkiraan tambahan biaya EV selama 5 tahun"}
                </p>
                <p
                  className={
                    hasil.evLebihHemat
                      ? "mt-1 text-2xl font-semibold tabular-nums text-emerald-800 dark:text-emerald-300 sm:text-3xl"
                      : "mt-1 text-2xl font-semibold tabular-nums text-amber-800 dark:text-amber-300 sm:text-3xl"
                  }
                >
                  {formatRupiah(Math.abs(hasil.penghematanLimaTahun))}
                </p>
                <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                  ± {formatRupiah(Math.abs(hasil.penghematanPerBulan))}/bulan · ±{" "}
                  {formatRupiah(Math.abs(hasil.penghematanPerTahun))}/tahun
                </p>
              </div>

              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-zinc-200 text-xs text-zinc-500 dark:border-zinc-800">
                      <th className="py-2 pr-3 font-medium">Komponen</th>
                      <th className="py-2 pr-3 text-right font-medium">EV</th>
                      <th className="py-2 text-right font-medium">Mobil bensin</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                    <tr>
                      <td className="py-2 pr-3 text-zinc-700 dark:text-zinc-300">
                        Energi / BBM per bulan
                      </td>
                      <td className="py-2 pr-3 text-right tabular-nums text-zinc-900 dark:text-zinc-100">
                        {formatRupiah(hasil.energiEvPerBulan)}
                      </td>
                      <td className="py-2 text-right tabular-nums text-zinc-900 dark:text-zinc-100">
                        {formatRupiah(hasil.bbmPerBulan)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2 pr-3 text-zinc-700 dark:text-zinc-300">
                        Servis per bulan
                      </td>
                      <td className="py-2 pr-3 text-right tabular-nums text-zinc-900 dark:text-zinc-100">
                        {formatRupiah(hasil.servisEvPerBulan)}
                      </td>
                      <td className="py-2 text-right tabular-nums text-zinc-900 dark:text-zinc-100">
                        {formatRupiah(hasil.servisBensinPerBulan)}
                      </td>
                    </tr>
                    <tr className="font-semibold">
                      <td className="py-2 pr-3 text-zinc-900 dark:text-zinc-100">Total per bulan</td>
                      <td className="py-2 pr-3 text-right tabular-nums text-zinc-900 dark:text-zinc-100">
                        {formatRupiah(hasil.evPerBulan)}
                      </td>
                      <td className="py-2 text-right tabular-nums text-zinc-900 dark:text-zinc-100">
                        {formatRupiah(hasil.bensinPerBulan)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2 pr-3 text-zinc-700 dark:text-zinc-300">Total per tahun</td>
                      <td className="py-2 pr-3 text-right tabular-nums text-zinc-900 dark:text-zinc-100">
                        {formatRupiah(hasil.evPerTahun)}
                      </td>
                      <td className="py-2 text-right tabular-nums text-zinc-900 dark:text-zinc-100">
                        {formatRupiah(hasil.bensinPerTahun)}
                      </td>
                    </tr>
                    <tr className="font-semibold">
                      <td className="py-2 pr-3 text-zinc-900 dark:text-zinc-100">Total 5 tahun</td>
                      <td className="py-2 pr-3 text-right tabular-nums text-emerald-800 dark:text-emerald-300">
                        {formatRupiah(hasil.evLimaTahun)}
                      </td>
                      <td className="py-2 text-right tabular-nums text-zinc-900 dark:text-zinc-100">
                        {formatRupiah(hasil.bensinLimaTahun)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <dl className="mt-4 grid gap-2 rounded-xl bg-zinc-50 p-3 text-xs sm:grid-cols-2 dark:bg-zinc-950/60">
                <div>
                  <dt className="text-zinc-500">Konsumsi energi EV (estimasi)</dt>
                  <dd className="font-medium text-zinc-800 dark:text-zinc-200">
                    {formatDesimal(hasil.kwhPerKm, 3)} kWh/km
                  </dd>
                </div>
                <div>
                  <dt className="text-zinc-500">Energi listrik EV per bulan</dt>
                  <dd className="font-medium text-zinc-800 dark:text-zinc-200">
                    {formatRupiah(hasil.energiEvPerBulan)}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-zinc-500">Rumus yang dipakai</dt>
                  <dd className="mt-0.5 leading-5 text-zinc-600 dark:text-zinc-400">
                    kWh/km = (baterai ÷ range) × 1,1 · Energi EV/bulan = km/hari × 30 × kWh/km ×
                    tarif listrik · BBM/bulan = km/hari × 30 × (konsumsi ÷ 100) × harga bensin ·
                    Servis/bulan = servis tahunan ÷ 12 · Total 5 tahun = total/bulan × 60.
                  </dd>
                </div>
              </dl>
            </>
          )}
        </section>
      </div>

      <p className="rounded-xl border border-zinc-200 bg-white px-4 py-3 text-xs leading-5 text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
        <strong>Catatan:</strong> simulasi ini adalah alat perbandingan edukatif, bukan penawaran
        keuangan. Perhitungan <strong>tidak</strong> termasuk penyusutan, asuransi, pajak, ban, dan
        nilai jual kembali. Angka tarif listrik, harga bensin, konsumsi bensin, serta servis adalah
        asumsi yang dapat diubah dan bukan harga resmi. Harga &amp; spesifikasi model dapat berubah.
      </p>
    </div>
  );
}
