import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeAdminApi, parseJsonBody } from "@/lib/admin/api";
import { bolehUbahRole, dealerUntukRole } from "@/lib/admin/rules";
import { userRoleUpdateSchema } from "@/lib/admin/schemas";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const uuid = z.string().uuid();

/**
 * PATCH /api/admin/users/[id] — ubah role & dealer pengguna (khusus admin).
 * - Sales wajib punya dealer; role lain dealer_id = null.
 * - Admin terakhir tidak dapat diturunkan.
 */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await authorizeAdminApi();
  if (auth.error) return auth.error;

  const { id } = await params;
  if (!uuid.safeParse(id).success) {
    return NextResponse.json({ error: "ID pengguna tidak valid." }, { status: 400 });
  }

  const { body, error } = await parseJsonBody(request);
  if (error) return error;

  const parsed = userRoleUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Input role tidak valid." },
      { status: 400 },
    );
  }
  const { role: roleBaru } = parsed.data;

  const supabase = await createClient();
  const { data: target, error: readError } = await supabase
    .from("profiles")
    .select("id, nama, email, role, dealer_id")
    .eq("id", id)
    .maybeSingle();
  if (readError) {
    console.error("[admin-users] gagal membaca profil:", readError.message);
    return NextResponse.json({ error: "Gagal memuat pengguna." }, { status: 500 });
  }
  if (!target) {
    return NextResponse.json({ error: "Pengguna tidak ditemukan." }, { status: 404 });
  }

  const dealerCheck = dealerUntukRole(roleBaru, parsed.data.dealer_id ?? null);
  if (!dealerCheck.ok) {
    return NextResponse.json({ error: dealerCheck.error }, { status: 400 });
  }
  const dealerId = dealerCheck.dealerId;

  if (roleBaru === "sales" && dealerId) {
    const { data: dealer, error: dealerError } = await supabase
      .from("dealers")
      .select("id")
      .eq("id", dealerId)
      .maybeSingle();
    if (dealerError) {
      console.error("[admin-users] gagal memeriksa dealer:", dealerError.message);
      return NextResponse.json({ error: "Gagal memeriksa dealer." }, { status: 500 });
    }
    if (!dealer) {
      return NextResponse.json({ error: "Dealer tidak ditemukan." }, { status: 400 });
    }
  }

  if (target.role === "admin" && roleBaru !== "admin") {
    const { count, error: countError } = await supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "admin")
      .neq("id", id);
    if (countError) {
      console.error("[admin-users] gagal menghitung admin:", countError.message);
      return NextResponse.json({ error: "Gagal memeriksa jumlah admin." }, { status: 500 });
    }
    const cek = bolehUbahRole({
      roleLama: target.role,
      roleBaru,
      jumlahAdminLain: count ?? 0,
    });
    if (!cek.ok) {
      return NextResponse.json({ error: cek.error }, { status: 400 });
    }
  }

  const { data: updated, error: updateError } = await supabase
    .from("profiles")
    .update({ role: roleBaru, dealer_id: dealerId })
    .eq("id", id)
    .select("id, nama, email, role, dealer_id")
    .maybeSingle();

  if (updateError) {
    console.error("[admin-users] gagal mengubah role:", updateError.message);
    return NextResponse.json({ error: "Gagal memperbarui peran pengguna." }, { status: 500 });
  }
  if (!updated) {
    return NextResponse.json({ error: "Pengguna tidak ditemukan." }, { status: 404 });
  }

  return NextResponse.json({ ok: true, profile: updated });
}
