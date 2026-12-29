import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/auth-shell";
import { RegisterForm } from "@/components/auth/register-form";
import { homeForRole } from "@/lib/auth/roles";
import { getCurrentUser } from "@/lib/auth/server";

export const metadata: Metadata = { title: "Daftar — VinFast Cocok" };

export default async function DaftarPage() {
  const current = await getCurrentUser();
  if (current) {
    redirect(homeForRole(current.profile.role));
  }

  return (
    <AuthShell
      title="Daftar akun calon pembeli"
      subtitle="Akun baru otomatis berperan sebagai calon pembeli. Akun sales dan admin dibuat oleh admin."
    >
      <RegisterForm />
    </AuthShell>
  );
}
