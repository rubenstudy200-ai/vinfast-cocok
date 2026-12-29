-- Migrasi tabel car_models (ERD v1.3, Langkah 1)
-- Sumber data diisi pada Langkah 3 (seed) dari data/models.json setelah user verifikasi.
-- Tidak ada seed di file ini dan tidak ada tabel battery_sims (P3, Langkah 13).

create extension if not exists pgcrypto;

create table if not exists public.car_models (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  nama text not null,
  varian text,
  harga_otr bigint not null,
  harga_tanpa_baterai bigint,
  kursi integer,
  jarak_tempuh_km integer not null,
  standar_jarak text not null default 'NEDC',
  catatan_jarak text,
  baterai_kwh numeric(6,2) not null,
  daya_ac_kw numeric(6,2),
  daya_dc_kw numeric(6,2),
  waktu_charging_dc_menit integer,
  rentang_charging_dc text,
  catatan_charging text,
  konsumsi_kwh_per_100km numeric(6,2),
  gambar_url text not null,
  deskripsi text not null,
  sumber_url text not null,
  diambil_pada date not null,
  aktif boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint car_models_slug_format check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  constraint car_models_nama_not_blank check (btrim(nama) <> ''),
  constraint car_models_harga_otr_positif check (harga_otr > 0),
  constraint car_models_harga_tanpa_baterai_positif check (
    harga_tanpa_baterai is null or harga_tanpa_baterai > 0
  ),
  constraint car_models_kursi_valid check (kursi is null or kursi > 0),
  constraint car_models_jarak_tempuh_positif check (jarak_tempuh_km > 0),
  constraint car_models_standar_jarak_nedc check (standar_jarak = 'NEDC'),
  constraint car_models_baterai_positif check (baterai_kwh > 0),
  constraint car_models_daya_ac_valid check (daya_ac_kw is null or daya_ac_kw > 0),
  constraint car_models_daya_dc_valid check (daya_dc_kw is null or daya_dc_kw > 0),
  constraint car_models_waktu_charging_dc_valid check (
    waktu_charging_dc_menit is null or waktu_charging_dc_menit > 0
  ),
  constraint car_models_konsumsi_valid check (
    konsumsi_kwh_per_100km is null or konsumsi_kwh_per_100km > 0
  )
);

comment on table public.car_models is 'Model kendaraan listrik VinFast Indonesia; data dari data/models.json (harga OTR indikatif Jakarta, dapat berubah).';
comment on column public.car_models.harga_otr is 'Harga OTR indikatif (Rp) dengan baterai, dari vinfastauto.id/id/price-list.';
comment on column public.car_models.harga_tanpa_baterai is 'Harga OTR indikatif (Rp) tanpa baterai (skema sewa baterai).';
comment on column public.car_models.standar_jarak is 'Standar pengukuran jarak tempuh; selalu NEDC di sumber resmi Indonesia.';
comment on column public.car_models.catatan_jarak is 'Catatan konflik/ketidaklengkapan angka jarak tempuh antar sumber resmi.';
comment on column public.car_models.daya_dc_kw is 'Daya DC maksimum kendaraan (kW); null bila tidak dipublikasikan (sumber resmi hanya memuat waktu/rentang DC).';
comment on column public.car_models.waktu_charging_dc_menit is 'Waktu charging cepat DC (menit) sesuai rentang_charging_dc.';
comment on column public.car_models.rentang_charging_dc is 'Rentang pengisian DC, mis. 10%-70% atau 0%-70%.';
comment on column public.car_models.catatan_charging is 'Catatan konflik/ketidaklengkapan data charging antar sumber resmi.';

-- Trigger updated_at
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists car_models_set_updated_at on public.car_models;
create trigger car_models_set_updated_at
  before update on public.car_models
  for each row
  execute function public.set_updated_at();

-- RLS: publik hanya baca model aktif; tulis (CRUD admin) lewat server action/service role.
alter table public.car_models enable row level security;

drop policy if exists "car_models_select_aktif" on public.car_models;
create policy "car_models_select_aktif"
  on public.car_models
  for select
  to anon, authenticated
  using (aktif = true);
