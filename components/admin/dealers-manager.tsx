"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ADMIN_ALERT_ERROR,
  ADMIN_ALERT_SUCCESS,
  ADMIN_BTN_EDIT,
  ADMIN_BTN_PRIMARY,
  ADMIN_BTN_SECONDARY,
  ADMIN_INPUT,
  ADMIN_ROW,
  AdminBadge,
  AdminPanel,
  AdminStatCard,
  IkonArsip,
  IkonCek,
  IkonLokasi,
} from "@/components/admin/admin-ui";
import { formatJamSlot } from "@/lib/utils/format";

export type AdminDealerRow = {
  id: string;
  nama: string;
  kota: string;
  alamat: string | null;
  telepon: string | null;
  jam_buka: string;
  jam_tutup: string;
  aktif: boolean;
  sumber: string;
};

type FormState = {
  nama: string;
  kota: string;
  alamat: string;
  telepon: string;
  jam_buka: string;
  jam_tutup: string;
  sumber: string;
  aktif: boolean;
};

function toForm(dealer: AdminDealerRow | null): FormState {
  if (!dealer) {
    return {
      nama: "",
      kota: "",
      alamat: "",
      telepon: "",
      jam_buka: "08:00",
      jam_tutup: "17:00",
      sumber: "dealer locator resmi",
      aktif: true,
    };
  }
  return {
    nama: dealer.nama,
    kota: dealer.kota,
    alamat: dealer.alamat ?? "",
    telepon: dealer.telepon ?? "",
    jam_buka: formatJamSlot(dealer.jam_buka),
    jam_tutup: formatJamSlot(dealer.jam_tutup),
    sumber: dealer.sumber,
    aktif: dealer.aktif,
  };
}

export function DealersManager({ dealers }: { dealers: AdminDealerRow[] }) {
  const router = useRouter();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AdminDealerRow | null>(null);
  const [form, setForm] = useState<FormState>(() => toForm(null));
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [cari, setCari] = useState("");
  const formRef = useRef<HTMLDivElement>(null);
  const query = cari.trim().toLowerCase();
  const dealerTersaring = query
    ? dealers.filter((d) => d.nama.toLowerCase().includes(query))
    : dealers;

  useEffect(() => {
    if (formOpen) {
      formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [formOpen, editing]);

  const jumlahAktif = dealers.filter((d) => d.aktif).length;
  const jumlahNonaktif = dealers.length - jumlahAktif;

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function bukaTambah() {
    setEditing(null);
    setForm(toForm(null));
    setError(null);
    setSuccess(null);
    setFormOpen(true);
  }

  function bukaUbah(dealer: AdminDealerRow) {
    setEditing(dealer);
    setForm(toForm(dealer));
    setError(null);
    setSuccess(null);
    setFormOpen(true);
  }

  async function simpan(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    if (!form.jam_buka || !form.jam_tutup || form.jam_tutup <= form.jam_buka) {
      setError("Jam tutup harus setelah jam buka.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(
        editing ? `/api/admin/dealers/${editing.id}` : "/api/admin/dealers",
        {
          method: editing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            nama: form.nama,
            kota: form.kota,
            alamat: form.alamat.trim() ? form.alamat : null,
            telepon: form.telepon.trim() ? form.telepon : null,
            jam_buka: form.jam_buka,
            jam_tutup: form.jam_tutup,
            sumber: form.sumber,
            aktif: form.aktif,
          }),
        },
      );
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Gagal menyimpan dealer.");
      setSuccess(editing ? "Dealer berhasil diperbarui." : "Dealer berhasil ditambahkan.");
      setFormOpen(false);
      setEditing(null);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan dealer.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleAktif(dealer: AdminDealerRow) {
    setError(null);
    setSuccess(null);
    setBusyId(dealer.id);
    try {
      const res = await fetch(`/api/admin/dealers/${dealer.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ aktif: !dealer.aktif }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Gagal mengubah status dealer.");
      setSuccess(
        dealer.aktif
          ? `Dealer ${dealer.nama} dinonaktifkan (soft delete).`
          : `Dealer ${dealer.nama} diaktifkan kembali.`,
      );
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengubah status dealer.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-3">
        <AdminStatCard
          label="Total dealer"
          value={dealers.length}
          hint="dealer terdaftar"
          icon={<IkonLokasi />}
        />
        <AdminStatCard
          label="Dealer aktif"
          value={jumlahAktif}
          hint="dapat dipilih untuk booking"
          icon={<IkonCek />}
        />
        <AdminStatCard
          label="Nonaktif"
          value={jumlahNonaktif}
          hint="tetap tersimpan (soft delete)"
          icon={<IkonArsip />}
        />
      </div>

      {error ? (
        <p role="alert" className={ADMIN_ALERT_ERROR}>
          {error}
        </p>
      ) : null}
      {success ? (
        <p role="status" className={ADMIN_ALERT_SUCCESS}>
          {success}
        </p>
      ) : null}

      {formOpen ? (
        <div ref={formRef} className="scroll-mt-4">
        <AdminPanel
          title={editing ? `Ubah dealer: ${editing.nama}` : "Tambah dealer baru"}
          description="Lengkapi data dealer resmi atau beri label sumber yang jelas untuk data yang belum terverifikasi."
        >
          <form onSubmit={simpan} className="mt-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block sm:col-span-2">
                <span className="mb-1 block text-xs font-medium text-zinc-700">
                  Nama dealer *
                </span>
                <input
                  required
                  value={form.nama}
                  onChange={(e) => set("nama", e.target.value)}
                  className={ADMIN_INPUT}
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-zinc-700">Kota *</span>
                <input
                  required
                  value={form.kota}
                  onChange={(e) => set("kota", e.target.value)}
                  className={ADMIN_INPUT}
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-zinc-700">Telepon</span>
                <input
                  value={form.telepon}
                  onChange={(e) => set("telepon", e.target.value)}
                  className={ADMIN_INPUT}
                />
              </label>
              <label className="block sm:col-span-2">
                <span className="mb-1 block text-xs font-medium text-zinc-700">Alamat</span>
                <input
                  value={form.alamat}
                  onChange={(e) => set("alamat", e.target.value)}
                  className={ADMIN_INPUT}
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-zinc-700">Jam buka *</span>
                <input
                  required
                  type="time"
                  value={form.jam_buka}
                  onChange={(e) => set("jam_buka", e.target.value)}
                  className={ADMIN_INPUT}
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-zinc-700">
                  Jam tutup * <span className="font-normal">(harus setelah jam buka)</span>
                </span>
                <input
                  required
                  type="time"
                  value={form.jam_tutup}
                  onChange={(e) => set("jam_tutup", e.target.value)}
                  className={ADMIN_INPUT}
                />
              </label>
              <label className="block sm:col-span-2">
                <span className="mb-1 block text-xs font-medium text-zinc-700">
                  Sumber data / label
                </span>
                <input
                  value={form.sumber}
                  onChange={(e) => set("sumber", e.target.value)}
                  className={ADMIN_INPUT}
                  placeholder="dealer locator resmi"
                />
                <span className="mt-1 block text-[11px] text-zinc-500">
                  Gunakan label jelas, mis. &ldquo;dealer locator resmi&rdquo; untuk data yang
                  belum terverifikasi.
                </span>
              </label>
            </div>
            <label className="mt-3 flex items-center gap-2 text-sm text-zinc-700">
              <input
                type="checkbox"
                checked={form.aktif}
                onChange={(e) => set("aktif", e.target.checked)}
                className="h-4 w-4 rounded border-zinc-300 accent-blue-700"
              />
              Dealer aktif (dapat dipilih untuk booking &ldquo;Minta dihubungi sales&rdquo;)
            </label>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={saving}
                className={ADMIN_BTN_PRIMARY}
              >
                {saving ? "Menyimpan…" : "Simpan dealer"}
              </button>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                disabled={saving}
                className={ADMIN_BTN_SECONDARY}
              >
                Batal
              </button>
            </div>
          </form>
        </AdminPanel>
        </div>
      ) : null}

      <AdminPanel
        title="Daftar dealer"
        description={`${dealers.length} dealer terdaftar (${jumlahAktif} aktif). Nonaktifkan dealer alih-alih menghapus agar riwayat booking tetap utuh (soft delete).`}
        action={
          <button type="button" onClick={bukaTambah} className={ADMIN_BTN_PRIMARY}>
            + Tambah dealer
          </button>
        }
      >
        <div className="mt-4">
          <input
            type="search"
            value={cari}
            onChange={(e) => setCari(e.target.value)}
            placeholder="Cari nama dealer…"
            aria-label="Cari nama dealer"
            className={ADMIN_INPUT}
          />
        </div>
        {dealerTersaring.length === 0 ? (
          <p className="mt-4 rounded-xl bg-zinc-50/80 px-4 py-6 text-center text-sm text-zinc-500">
            {dealers.length === 0
              ? "Belum ada dealer terdaftar."
              : "Tidak ada dealer yang cocok dengan pencarian."}
          </p>
        ) : (
        <ul className="mt-3 space-y-2.5">
          {dealerTersaring.map((d) => (
            <li key={d.id} className={ADMIN_ROW}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-semibold text-zinc-900">{d.nama}</h3>
                    <AdminBadge tone={d.aktif ? "emerald" : "zinc"}>
                      {d.aktif ? "Aktif" : "Nonaktif"}
                    </AdminBadge>
                  </div>
                  <p className="mt-1 text-sm text-zinc-700">
                    {d.kota} · jam {formatJamSlot(d.jam_buka)}–{formatJamSlot(d.jam_tutup)} WIB
                  </p>
                  <p className="mt-0.5 text-xs text-zinc-500">
                    {d.alamat ?? "Alamat belum tersedia"}
                  </p>
                  <p className="text-xs text-zinc-500">
                    {d.telepon ?? "Telepon belum tersedia"}
                  </p>
                </div>
                <div className="ml-auto flex shrink-0 flex-wrap justify-end gap-2">
                  <button type="button" onClick={() => bukaUbah(d)} className={ADMIN_BTN_EDIT}>
                    Ubah
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleAktif(d)}
                    disabled={busyId === d.id}
                    className={ADMIN_BTN_SECONDARY}
                  >
                    {busyId === d.id ? "Memproses…" : d.aktif ? "Nonaktifkan" : "Aktifkan"}
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
        )}
      </AdminPanel>
    </div>
  );
}
