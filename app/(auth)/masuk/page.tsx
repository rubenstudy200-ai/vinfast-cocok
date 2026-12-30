import { redirect } from "next/navigation";
import { homeForRole } from "@/lib/auth/roles";
import { getCurrentUser } from "@/lib/auth/server";

/**
 * Login sekarang berupa pop-up di atas halaman web (bukan halaman penuh).
 * Rute /masuk hanya mengarahkan ke beranda dengan parameter ?login=1 agar
 * pop-up login terbuka di atas hero.
 */
export default async function MasukPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const current = await getCurrentUser();
  if (current) {
    redirect(homeForRole(current.profile.role));
  }
  const params = await searchParams;
  const next = Array.isArray(params.next) ? params.next[0] : params.next;
  // Booking menampilkan pop-up login di atas halaman booking itu sendiri.
  if (next === "/booking" || next?.startsWith("/booking?")) {
    redirect(next);
  }
  redirect(next ? `/?login=1&next=${encodeURIComponent(next)}` : "/?login=1");
}
