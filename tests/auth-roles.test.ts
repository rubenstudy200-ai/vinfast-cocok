import { describe, expect, it } from "vitest";
import {
  APP_ROLES,
  canAccessPath,
  homeForRole,
  isAuthPath,
  isProtectedPath,
  safeNextPath,
  type AppRole,
} from "@/lib/auth/roles";

describe("pemetaan beranda per role", () => {
  it("setiap role punya beranda yang boleh diaksesnya sendiri", () => {
    for (const role of APP_ROLES) {
      const home = homeForRole(role);
      // "/" adalah dashboard pembeli yang memanggil requireRole sendiri di halaman.
      expect(home === "/" || canAccessPath(role, home)).toBe(true);
    }
  });

  it("beranda sesuai keputusan desain", () => {
    expect(homeForRole("pembeli")).toBe("/");
    expect(homeForRole("sales")).toBe("/sales/prospek");
    expect(homeForRole("admin")).toBe("/admin");
  });
});

describe("canAccessPath — pembatasan halaman per role", () => {
  const cases: Array<[AppRole, string, boolean]> = [
    // pembeli
    ["pembeli", "/rekomendasi", true],
    ["pembeli", "/rekomendasi/riwayat", true],
    ["pembeli", "/chat", true],
    ["pembeli", "/simulasi-biaya", true],
    ["pembeli", "/booking", true],
    ["pembeli", "/booking/abc-123", true],
    ["pembeli", "/notifikasi", true],
    ["pembeli", "/profil", true],
    ["pembeli", "/admin", false],
    ["pembeli", "/admin/models", false],
    ["pembeli", "/sales", false],
    ["pembeli", "/sales/prospek", false],
    ["pembeli", "/sales/booking", false],
    // sales
    ["sales", "/sales", true],
    ["sales", "/sales/prospek", true],
    ["sales", "/sales/prospek/abc-123", true],
    ["sales", "/sales/booking", true],
    ["sales", "/notifikasi", true],
    ["sales", "/rekomendasi", false],
    ["sales", "/profil", false],
    ["sales", "/booking", false],
    ["sales", "/admin", false],
    ["sales", "/admin/users", false],
    // admin
    ["admin", "/admin", true],
    ["admin", "/admin/models", true],
    ["admin", "/admin/dealers", true],
    ["admin", "/admin/documents", true],
    ["admin", "/admin/users", true],
    ["admin", "/rekomendasi", false],
    ["admin", "/notifikasi", false],
    ["admin", "/sales/prospek", false],
    ["admin", "/sales", false],
  ];

  it.each(cases)("%s → %s = %s", (role, path, expected) => {
    expect(canAccessPath(role, path)).toBe(expected);
  });

  it("tidak terkecoh prefix mirip (mis. /administrator, /salesman)", () => {
    expect(canAccessPath("admin", "/administrator")).toBe(false);
    expect(canAccessPath("sales", "/salesman")).toBe(false);
    expect(canAccessPath("pembeli", "/chatroom")).toBe(false);
  });
});

describe("isProtectedPath & isAuthPath", () => {
  it("halaman terproteksi dikenali", () => {
    for (const p of [
      "/rekomendasi",
      "/chat",
      "/simulasi-biaya",
      "/booking",
      "/booking/1",
      "/profil",
      "/notifikasi",
      "/sales",
      "/sales/prospek",
      "/admin",
      "/admin/users",
    ]) {
      expect(isProtectedPath(p)).toBe(true);
    }
  });

  it("halaman publik/auth bukan halaman terproteksi", () => {
    for (const p of ["/", "/masuk", "/daftar", "/lainnya"]) {
      expect(isProtectedPath(p)).toBe(false);
    }
  });

  it("halaman auth dikenali", () => {
    expect(isAuthPath("/masuk")).toBe(true);
    expect(isAuthPath("/daftar")).toBe(true);
    expect(isAuthPath("/")).toBe(false);
    expect(isAuthPath("/masukan")).toBe(false);
  });
});

describe("safeNextPath — mencegah open redirect & lintas role", () => {
  it("mengizinkan path yang boleh diakses role tsb", () => {
    expect(safeNextPath("pembeli", "/booking/123")).toBe("/booking/123");
    expect(safeNextPath("sales", "/sales/prospek/abc")).toBe("/sales/prospek/abc");
    expect(safeNextPath("admin", "/admin/users")).toBe("/admin/users");
    expect(safeNextPath("pembeli", "/notifikasi?tab=baru")).toBe("/notifikasi?tab=baru");
  });

  it("mengalihkan ke beranda role bila next lintas role", () => {
    expect(safeNextPath("pembeli", "/admin/users")).toBe("/");
    expect(safeNextPath("sales", "/admin")).toBe("/sales/prospek");
    expect(safeNextPath("admin", "/rekomendasi")).toBe("/admin");
    expect(safeNextPath("pembeli", "/sales/booking")).toBe("/");
  });

  it("menolak URL eksternal, protocol-relative, dan path kosong", () => {
    for (const bad of [
      null,
      undefined,
      "",
      "https://evil.example/admin",
      "//evil.example",
      "/\\evil.example",
      "javascript:alert(1)",
      "admin",
    ]) {
      expect(safeNextPath("admin", bad)).toBe("/admin");
    }
  });

  it("menolak path /masuk atau /daftar sebagai next", () => {
    expect(safeNextPath("pembeli", "/masuk")).toBe("/");
    expect(safeNextPath("pembeli", "/daftar")).toBe("/");
  });
});
