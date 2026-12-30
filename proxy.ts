import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import {
  canAccessPath,
  homeForRole,
  isAuthPath,
  isProtectedPath,
  isPublicCustomerPath,
  type AppRole,
} from "@/lib/auth/roles";
import { isAppRole } from "@/lib/auth/types";

/**
 * Proxy (pengganti middleware di Next.js 16):
 * 1. Refresh sesi Supabase (cookie).
 * 2. Lindungi halaman sesuai role: pembeli / sales / admin.
 * 3. Arahkan pengguna yang sudah login dari /masuk atau /daftar ke beranda role-nya.
 */
export default async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  // Tanpa env Supabase: halaman publik tetap jalan, halaman terproteksi diarahkan ke /masuk.
  if (!url || !anonKey) {
    if (isProtectedPath(pathname)) {
      return NextResponse.redirect(
        new URL("/masuk?error=konfigurasi", request.url),
      );
    }
    return NextResponse.next();
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  const redirectWithCookies = (target: string) => {
    const res = NextResponse.redirect(new URL(target, request.url));
    for (const cookie of response.cookies.getAll()) {
      res.cookies.set(cookie);
    }
    return res;
  };

  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;

  if (claimsError || !userId) {
    // Halaman booking (form) tetap dirender untuk tamu: halaman itu sendiri
    // menampilkan pop-up login di atas halaman booking (bukan di atas hero).
    if (isProtectedPath(pathname) && !isPublicCustomerPath(pathname) && pathname !== "/booking") {
      const next = request.nextUrl.search
        ? `${pathname}${request.nextUrl.search}`
        : pathname;
      return redirectWithCookies(`/?login=1&next=${encodeURIComponent(next)}`);
    }
    return response;
  }

  // Ambil role dari profil (RLS: user hanya bisa membaca profilnya sendiri).
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", userId)
    .maybeSingle();

  const role: AppRole | null =
    profile && isAppRole(profile.role) ? profile.role : null;

  if (!role) {
    // User auth ada tetapi profil belum dibuat (mis. migrasi belum dijalankan).
    if (isProtectedPath(pathname)) {
      return redirectWithCookies("/masuk?error=profil");
    }
    return response;
  }

  // Sudah login tidak perlu membuka halaman auth.
  if (isAuthPath(pathname)) {
    return redirectWithCookies(homeForRole(role));
  }

  // Tolak akses lintas role: arahkan ke beranda role sendiri.
  if (isProtectedPath(pathname) && !canAccessPath(role, pathname)) {
    return redirectWithCookies(homeForRole(role));
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|css|js|map|mp4|webm|woff|woff2|ttf|txt|xml)$).*)",
  ],
};
