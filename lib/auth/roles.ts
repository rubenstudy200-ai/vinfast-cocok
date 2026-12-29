export const APP_ROLES = ["pembeli", "sales", "admin"] as const;
export type AppRole = (typeof APP_ROLES)[number];

export const ROLE_LABEL: Record<AppRole, string> = {
  pembeli: "Calon Pembeli",
  sales: "Sales Dealer",
  admin: "Admin",
};

export const HOME_FOR_ROLE: Record<AppRole, string> = {
  pembeli: "/",
  sales: "/sales/prospek",
  admin: "/admin",
};

export const AUTH_PATHS = ["/masuk", "/daftar"] as const;

export const ROLE_PATH_PREFIXES: Record<AppRole, readonly string[]> = {
  pembeli: [
    "/rekomendasi",
    "/chat",
    "/simulasi-biaya",
    "/booking",
    "/notifikasi",
    "/profil",
  ],
  sales: ["/sales", "/notifikasi"],
  admin: ["/admin"],
};

/** Halaman pembeli yang boleh dibuka tanpa login (publik). */
export const PUBLIC_CUSTOMER_PREFIXES: readonly string[] = [
  "/rekomendasi",
  "/simulasi-biaya",
];

export const PROTECTED_PREFIXES: readonly string[] = Array.from(
  new Set(Object.values(ROLE_PATH_PREFIXES).flat()),
);

/** Path publik yang boleh diakses tamu (tanpa login): beranda, rekomendasi, simulasi biaya. */
export function isPublicCustomerPath(pathname: string): boolean {
  return PUBLIC_CUSTOMER_PREFIXES.some((prefix) => matchesPrefix(pathname, prefix));
}

function matchesPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export function homeForRole(role: AppRole): string {
  return HOME_FOR_ROLE[role];
}

export function isAuthPath(pathname: string): boolean {
  return AUTH_PATHS.some((p) => matchesPrefix(pathname, p));
}

export function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some((prefix) => matchesPrefix(pathname, prefix));
}

/** Apakah role boleh mengakses pathname tertentu (halaman terproteksi). */
export function canAccessPath(role: AppRole, pathname: string): boolean {
  return ROLE_PATH_PREFIXES[role].some((prefix) => matchesPrefix(pathname, prefix));
}

/** Validasi tujuan redirect setelah login agar tidak menjadi open redirect. */
export function safeNextPath(role: AppRole, next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//")) {
    return homeForRole(role);
  }
  const clean = next.split("?")[0].split("#")[0];
  if (!canAccessPath(role, clean)) return homeForRole(role);
  return next;
}
