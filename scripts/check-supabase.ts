import "dotenv/config";
import { createAdminClient } from "../lib/supabase/admin";

async function main() {
  const supabase = createAdminClient();

  const { error: modelsError, count } = await supabase
    .from("car_models")
    .select("id", { count: "exact", head: true });

  if (modelsError) {
    throw new Error(`Gagal membaca car_models: ${modelsError.message}`);
  }

  const { data: dealers, error: dealersError } = await supabase
    .from("dealers")
    .select("id, nama")
    .limit(3);

  if (dealersError) {
    throw new Error(`Gagal membaca dealers: ${dealersError.message}`);
  }

  const { error: authError } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1 });
  if (authError) {
    throw new Error(`Gagal mengakses Supabase Auth admin: ${authError.message}`);
  }

  console.log("Koneksi Supabase OK.");
  console.log(`car_models: ${count ?? 0} baris`);
  console.log(`dealers (contoh): ${dealers?.length ?? 0} baris`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
