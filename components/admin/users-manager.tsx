"use client";

import { useState } from "react";
import {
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
import { ROLE_LABEL, type AppRole } from "@/lib/auth/roles";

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
  const dealerName =
    user.role === "sales"
      ? dealers.find((d) => d.id === user.dealer_id)?.nama ?? "dealer tidak ditemukan"
      : null;

  return (
    <li className={ADMIN_ROW}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold text-zinc-900">{user.nama}</p>
          <p className="mt-0.5 text-sm text-zinc-600">
            {user.email}
            {user.telepon ? ` · ${user.telepon}` : ""}
          </p>
        </div>
        <AdminBadge tone={ROLE_TONE[user.role]}>
          {ROLE_LABEL[user.role]}
          {dealerName ? ` · ${dealerName}` : ""}
        </AdminBadge>
      </div>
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
  const [cari, setCari] = useState("");
  const query = cari.trim().toLowerCase();
  const penggunaTersaring = query
    ? users.filter((u) => u.nama.toLowerCase().includes(query))
    : users;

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
        description={`${users.length} pengguna terdaftar. Sales terhubung ke dealer; role lain tidak memiliki dealer.`}
      >
        <div className="mt-4">
          <input
            type="search"
            value={cari}
            onChange={(e) => setCari(e.target.value)}
            placeholder="Cari nama pengguna…"
            aria-label="Cari nama pengguna"
            className={ADMIN_INPUT}
          />
        </div>
        {penggunaTersaring.length === 0 ? (
          <p className="mt-4 rounded-xl bg-zinc-50/80 px-4 py-6 text-center text-sm text-zinc-500">
            {users.length === 0
              ? "Belum ada pengguna terdaftar."
              : "Tidak ada pengguna yang cocok dengan pencarian."}
          </p>
        ) : (
          <ul className="mt-3 space-y-2.5">
            {penggunaTersaring.map((u) => (
              <UserRow key={u.id} user={u} dealers={dealers} />
            ))}
          </ul>
        )}
      </AdminPanel>
    </div>
  );
}
