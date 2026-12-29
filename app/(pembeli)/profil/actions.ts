"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { profileSchema } from "@/lib/auth/schemas";
import type { AuthActionState } from "@/lib/auth/types";

export async function simpanProfilAction(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Sesi Anda sudah berakhir. Silakan masuk kembali." };
  }

  const parsed = profileSchema.safeParse({
    nama: formData.get("nama"),
    telepon: formData.get("telepon") ?? "",
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Input tidak valid" };
  }

  // Hanya kolom nama & telepon yang diubah; role/dealer_id tidak pernah dikirim dari form.
  const { error } = await supabase
    .from("profiles")
    .update({
      nama: parsed.data.nama,
      telepon: parsed.data.telepon ? parsed.data.telepon : null,
    })
    .eq("id", user.id);

  if (error) {
    return { error: "Gagal menyimpan profil. Coba lagi." };
  }

  revalidatePath("/profil");
  revalidatePath("/");
  return { success: "Profil berhasil disimpan." };
}
