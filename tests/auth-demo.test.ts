import { describe, expect, it } from "vitest";
import {
  DEMO_ACCOUNTS,
  getDemoAccount,
  getDemoPassword,
  type DemoAccount,
} from "@/lib/auth/demo-accounts";

describe("akun demo untuk masuk cepat (/masuk)", () => {
  it("menyediakan 6 akun demo dummy dengan role & email yang benar", () => {
    expect(DEMO_ACCOUNTS).toHaveLength(6);
    expect(DEMO_ACCOUNTS.map((a) => a.id)).toEqual([
      "admin",
      "sales1",
      "sales2",
      "pembeli1",
      "pembeli2",
      "pembeli3",
    ]);
    expect(DEMO_ACCOUNTS.map((a) => a.role)).toEqual([
      "admin",
      "sales",
      "sales",
      "pembeli",
      "pembeli",
      "pembeli",
    ]);
    expect(DEMO_ACCOUNTS.map((a) => a.email)).toEqual([
      "admin@demo.local",
      "sales1@demo.local",
      "sales2@demo.local",
      "pembeli1@demo.local",
      "pembeli2@demo.local",
      "pembeli3@demo.local",
    ]);
    expect(new Set(DEMO_ACCOUNTS.map((a) => a.id)).size).toBe(6);
    expect(new Set(DEMO_ACCOUNTS.map((a) => a.email)).size).toBe(6);
  });

  it("hanya menyimpan nama env var, bukan nilai password", () => {
    const admin = getDemoAccount("admin");
    expect(admin?.envKey).toBe("DEMO_ADMIN_PASSWORD");
    expect(getDemoAccount("sales1")?.envKey).toBe("DEMO_SALES1_PASSWORD");
    expect(getDemoAccount("sales2")?.envKey).toBe("DEMO_SALES2_PASSWORD");
    expect(getDemoAccount("pembeli1")?.envKey).toBe("DEMO_PEMBELI_PASSWORD");
    expect(getDemoAccount("pembeli3")?.envKey).toBe("DEMO_PEMBELI_PASSWORD");

    const serialized = JSON.stringify(DEMO_ACCOUNTS);
    expect(serialized).not.toMatch(/password\s*:/i);
    expect(serialized).not.toContain("=.");
  });

  it("getDemoAccount mengembalikan null untuk id tak dikenal/kosong", () => {
    expect(getDemoAccount(null)).toBeNull();
    expect(getDemoAccount(undefined)).toBeNull();
    expect(getDemoAccount("")).toBeNull();
    expect(getDemoAccount("superadmin")).toBeNull();
  });

  it("getDemoPassword membaca env server, trim, dan null bila kosong", () => {
    const account = DEMO_ACCOUNTS[0] as DemoAccount;
    expect(getDemoPassword(account, { DEMO_ADMIN_PASSWORD: "  rahasia-lokal  " })).toBe(
      "rahasia-lokal",
    );
    expect(getDemoPassword(account, { DEMO_ADMIN_PASSWORD: "   " })).toBeNull();
    expect(getDemoPassword(account, {})).toBeNull();
    expect(getDemoPassword(account, { DEMO_SALES1_PASSWORD: "salah-variabel" })).toBeNull();
  });
});
