import type { ReactNode } from "react";

/** Gaya bersama halaman admin agar konsisten dengan dashboard. */
export const ADMIN_CARD =
  "rounded-2xl bg-white p-5 shadow-[0_2px_10px_rgba(16,24,40,0.04)]";

export const ADMIN_INPUT =
  "w-full rounded-xl border border-zinc-200 bg-zinc-50/70 px-3 py-2.5 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-600/15 disabled:cursor-not-allowed disabled:opacity-60";

export const ADMIN_BTN_PRIMARY =
  "vf-btn vf-btn-primary text-sm disabled:cursor-not-allowed";

export const ADMIN_BTN_SECONDARY =
  "inline-flex min-h-10 items-center justify-center rounded-xl border border-zinc-200 bg-white px-4 py-2 text-sm font-semibold text-zinc-700 transition hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-60";

export const ADMIN_BTN_EDIT =
  "inline-flex min-h-9 items-center justify-center rounded-xl bg-blue-50 px-3.5 py-1.5 text-sm font-semibold text-blue-700 transition hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-60";

export const ADMIN_BTN_DANGER =
  "inline-flex min-h-9 items-center justify-center rounded-xl bg-red-50 px-3.5 py-1.5 text-sm font-semibold text-red-700 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-60";

export const ADMIN_ROW =
  "rounded-xl bg-zinc-50/80 p-4 transition hover:bg-blue-50/40";

export const ADMIN_ALERT_ERROR =
  "rounded-xl border border-red-100 bg-red-50 px-4 py-2.5 text-sm text-red-700";

export const ADMIN_ALERT_SUCCESS =
  "rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800";

export function AdminPageHeader({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div>
      <h1 className="text-[28px] font-bold tracking-tight text-ink">{title}</h1>
      <p className="mt-1 max-w-3xl text-sm leading-6 text-zinc-500">{description}</p>
    </div>
  );
}

export function AdminStatCard({
  label,
  value,
  hint,
  icon,
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon: ReactNode;
}) {
  return (
    <div className={`${ADMIN_CARD} flex flex-col`}>
      <div className="flex items-start justify-between gap-3">
        <p className="pt-0.5 text-sm font-semibold text-zinc-900">{label}</p>
        <span
          aria-hidden="true"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-zinc-100 text-zinc-700"
        >
          {icon}
        </span>
      </div>
      <p className="mt-3 text-[30px] font-bold leading-none tracking-tight tabular-nums text-ink">
        {value}
      </p>
      {hint ? <p className="mt-2 text-xs leading-5 text-zinc-500">{hint}</p> : null}
    </div>
  );
}

export function AdminPanel({
  title,
  description,
  action,
  children,
  className = "",
}: {
  title?: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`${ADMIN_CARD} ${className}`}>
      {title || action ? (
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            {title ? (
              <h2 className="text-base font-semibold text-ink">{title}</h2>
            ) : null}
            {description ? (
              <p className="mt-1 max-w-2xl text-xs leading-5 text-zinc-500">
                {description}
              </p>
            ) : null}
          </div>
          {action ? <div className="shrink-0">{action}</div> : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export type AdminBadgeTone = "blue" | "emerald" | "amber" | "zinc" | "red";

const BADGE_TONE: Record<AdminBadgeTone, string> = {
  blue: "bg-blue-50 text-blue-700",
  emerald: "bg-emerald-50 text-emerald-700",
  amber: "bg-amber-50 text-amber-700",
  zinc: "bg-zinc-100 text-zinc-600",
  red: "bg-red-50 text-red-700",
};

export function AdminBadge({
  children,
  tone = "zinc",
}: {
  children: ReactNode;
  tone?: AdminBadgeTone;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${BADGE_TONE[tone]}`}
    >
      {children}
    </span>
  );
}

/* Ikon garis sederhana untuk kartu statistik. */
function IkonGaya({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="h-[18px] w-[18px]">
      {children}
    </svg>
  );
}

export function IkonMobil() {
  return (
    <IkonGaya>
      <path
        d="M4 15.5V12l1.8-4.2A2 2 0 0 1 7.6 6.5h8.8a2 2 0 0 1 1.8 1.3L20 12v3.5M4 15.5h16M4 15.5V18h2.2v-2.5M17.8 15.5V18H20v-2.5M7 12h10"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </IkonGaya>
  );
}

export function IkonLokasi() {
  return (
    <IkonGaya>
      <path
        d="M12 21s6-5.2 6-10.2A6 6 0 0 0 6 10.8C6 15.8 12 21 12 21Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="10.5" r="2.2" stroke="currentColor" strokeWidth="1.8" />
    </IkonGaya>
  );
}

export function IkonDokumen() {
  return (
    <IkonGaya>
      <path
        d="M7 3.5h7l4 4V20a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 20V5A1.5 1.5 0 0 1 7.5 3.5Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M13.5 3.8V8H18M9 12h6M9 15.5h6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </IkonGaya>
  );
}

export function IkonPengguna() {
  return (
    <IkonGaya>
      <circle cx="12" cy="8" r="3.5" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M5 20c.6-3.8 3.2-6 7-6s6.4 2.2 7 6"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </IkonGaya>
  );
}

export function IkonCek() {
  return (
    <IkonGaya>
      <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.8" />
      <path d="M8.3 12.2l2.5 2.5 4.9-5.2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </IkonGaya>
  );
}

export function IkonArsip() {
  return (
    <IkonGaya>
      <path
        d="M4.5 7.5h15M6 7.5v11A1.5 1.5 0 0 0 7.5 20h9a1.5 1.5 0 0 0 1.5-1.5v-11M5 4h14v3.5H5V4ZM10 11.5h4"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </IkonGaya>
  );
}

export function IkonPerisai() {
  return (
    <IkonGaya>
      <path
        d="M12 3.5l7 2.8v5.2c0 4.2-2.8 7.4-7 9-4.2-1.6-7-4.8-7-9V6.3l7-2.8Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M9 12.2l2.1 2.1 4-4.2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </IkonGaya>
  );
}

export function IkonTas() {
  return (
    <IkonGaya>
      <path
        d="M5.5 8.5h13l1 11.5h-15l1-11.5ZM9 8.5V7a3 3 0 0 1 6 0v1.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </IkonGaya>
  );
}
