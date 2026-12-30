"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  ADMIN_ALERT_ERROR,
  ADMIN_ALERT_SUCCESS,
  ADMIN_BTN_PRIMARY,
  ADMIN_INPUT,
  ADMIN_ROW,
  AdminBadge,
  AdminPanel,
  AdminStatCard,
  IkonCek,
  IkonPengguna,
  IkonPerisai,
  IkonTas,
  type AdminBadgeTone,
} from "@/components/admin/admin-ui";
import { APP_ROLES, ROLE_LABEL, type AppRole } from "@/lib/auth/roles";

export type AdminUserRow = {
  id: string;
  nama: string;
  email: string;
  telepon: string | null;
  role: AppRole;
  dealer_id: string | null;
};

export type AdminDealerOption = {
  id: string;
  nama: string;
  kota: string;
  aktif: boolean;
};

const ROLE_TONE: Record<AppRole, AdminBadgeTone> = {
  admin: "blue",
  sales: "amber",
  pembeli: "emerald",
};

function UserRow({
  user,
  dealers,
}: {
  user: AdminUserRow;
  dealers: AdminDealerOption[];
}) {
  const router = useRouter();
  const [role, setRole] = useState<AppRole>(user.role);
  const [dealerId, setDealerId] = useState(user.dealer_id ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const berubah = role !== user.role || (role === "sales" ? dealerId !== (user.dealer_id ?? "") : false);

  async function simpan(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    if (role === "sales" && !dealerId) {
      setError("Sales wajib memilih dealer.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/users/${user.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role,
          dealer_id: role === "sales" ? dealerId : null,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Gagal memperbarui peran pengguna.");
      setSuccess("Peran & dealer berhasil diperbarui.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memperbarui peran pengguna.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <li className={ADMIN_ROW}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold text-zinc-900">{user.nama}</p>
          <p className="mt-0.5 text-sm text-zinc-600">
            {user.email}
            {user.telepon ? ` · ${user.telepon}` : ""}
          </p>
          <p className="mt-0.5 text-xs text-zinc-500">
            Saat ini: {ROLE_LABEL[user.role]}
            {user.role === "sales"
              ? ` · ${dealers.find((d) => d.id === user.dealer_id)?.nama ?? "dealer tidak ditemukan"}`
              : ""}
          </p>
        </div>
        <AdminBadge tone={ROLE_TONE[user.role]}>{ROLE_LABEL[user.role]}</AdminBadge>
      </div>

      <form
        onSubmit={simpan}
        className="mt-3 grid gap-2.5 border-t border-zinc-200/70 pt-3 sm:grid-cols-[160px_1fr_auto] sm:items-end"
      >
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-zinc-700">Role</span>
          <select
            value={role}
            onChange={(e) => {
              const next = e.target.value as AppRole;
              setRole(next);
              if (next !== "sales") setDealerId("");
              setSuccess(null);
            }}
            disabled={saving}
            className={ADMIN_INPUT}
          >
            {APP_ROLES.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABEL[r]}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-zinc-700">
            Dealer {role === "sales" ? "*" : "(hanya untuk sales)"}
          </span>
          <select
            value={dealerId}
            onChange={(e) => {
              setDealerId(e.target.value);
              setSuccess(null);
            }}
            disabled={saving || role !== "sales"}
            className={ADMIN_INPUT}
          >
            <option value="">— Pilih dealer —</option>
            {dealers.map((d) => (
              <option key={d.id} value={d.id}>
                {d.nama} · {d.kota}
                {d.aktif ? "" : " (nonaktif)"}
              </option>
            ))}
          </select>
        </label>
        <button
          type="submit"
          disabled={saving || !berubah}
          className={ADMIN_BTN_PRIMARY}
        >
          {saving ? "Menyimpan…" : "Simpan"}
        </button>
      </form>

      {error ? (
        <p role="alert" className={`mt-2 ${ADMIN_ALERT_ERROR}`}>
          {error}
        </p>
      ) : null}
      {success ? (
        <p role="status" className={`mt-2 ${ADMIN_ALERT_SUCCESS}`}>
          {success}
        </p>
      ) : null}
    </li>
  );
}

export function UsersManager({
  users,
  dealers,
}: {
  users: AdminUserRow[];
  dealers: AdminDealerOption[];
}) {
  const jumlahAdmin = users.filter((u) => u.role === "admin").length;
  const jumlahSales = users.filter((u) => u.role === "sales").length;
  const jumlahPembeli = users.filter((u) => u.role === "pembeli").length;

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AdminStatCard
          label="Total pengguna"
          value={users.length}
          hint="pengguna terdaftar"
          icon={<IkonPengguna />}
        />
        <AdminStatCard
          label="Admin"
          value={jumlahAdmin}
          hint="pengelola sistem"
          icon={<IkonPerisai />}
        />
        <AdminStatCard
          label="Sales"
          value={jumlahSales}
          hint="terhubung ke dealer"
          icon={<IkonTas />}
        />
        <AdminStatCard
          label="Calon pembeli"
          value={jumlahPembeli}
          hint="pengguna pembeli"
          icon={<IkonCek />}
        />
      </div>

      <AdminPanel
        title="Daftar pengguna & role"
        description={`${users.length} pengguna terdaftar. Sales wajib terhubung ke dealer; role lain tidak memiliki dealer. Admin terakhir tidak dapat diturunkan.`}
      >
        <ul className="mt-4 space-y-2.5">
          {users.map((u) => (
            <UserRow key={u.id} user={u} dealers={dealers} />
          ))}
        </ul>
      </AdminPanel>
    </div>
  );
}
