-- Migrasi skema inti P1+P2 sesuai ERD v1.3 (PRD bagian 6.3–6.4)
-- Melanjutkan 20261229000000_car_models.sql (tabel car_models + trigger updated_at).
-- TIDAK membuat tabel battery_sims (P3, migrasi terpisah di Langkah 13).
-- TIDAK ada kolom embedding; retrieval RAG leksikal (tsvector + pg_trgm).

create extension if not exists pgcrypto;
create extension if not exists pg_trgm;

-- ---------------------------------------------------------------------------
-- Enum
-- ---------------------------------------------------------------------------
do $$ begin
  create type public.user_role as enum ('pembeli', 'sales', 'admin');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.recommendation_status as enum ('ok', 'tidak_ada_model');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.alasan_sumber as enum ('llm', 'template');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.booking_status as enum ('diajukan', 'dikonfirmasi', 'selesai', 'batal');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.chat_role as enum ('user', 'assistant');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.kategori_jawaban as enum ('terjawab', 'tidak_tahu', 'ditolak');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.sales_request_status as enum ('baru', 'ditindaklanjuti');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.kategori_keraguan as enum (
    'baterai', 'charging_jarak', 'purnajual_jual_kembali', 'harga', 'lainnya'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.tingkat_minat as enum ('rendah', 'sedang', 'tinggi');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.concern_status as enum ('terklasifikasi', 'gagal');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.notification_type as enum ('booking_baru', 'status_booking', 'permintaan_sales');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------------
-- Tabel
-- ---------------------------------------------------------------------------

-- dealers
create table if not exists public.dealers (
  id uuid primary key default gen_random_uuid(),
  nama text not null unique,
  kota text not null,
  alamat text,
  telepon text,
  jam_buka time not null default '08:00',
  jam_tutup time not null default '17:00',
  aktif boolean not null default true,
  sumber text not null default 'dummy simulasi',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint dealers_nama_not_blank check (btrim(nama) <> ''),
  constraint dealers_kota_not_blank check (btrim(kota) <> ''),
  constraint dealers_jam_valid check (jam_tutup > jam_buka)
);

-- profiles (1-1 dengan auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nama text not null,
  email text not null,
  telepon text,
  role public.user_role not null default 'pembeli',
  dealer_id uuid references public.dealers (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_nama_not_blank check (btrim(nama) <> ''),
  constraint profiles_email_not_blank check (btrim(email) <> ''),
  constraint profiles_dealer_sesuai_role check (
    (role = 'sales' and dealer_id is not null)
    or (role <> 'sales' and dealer_id is null)
  )
);

create unique index if not exists profiles_email_lower_uidx on public.profiles (lower(email));
create index if not exists profiles_dealer_idx on public.profiles (dealer_id);
create index if not exists profiles_role_idx on public.profiles (role);

-- recommendations (header)
create table if not exists public.recommendations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  budget bigint not null,
  jarak_harian_km integer not null,
  penumpang integer not null,
  daya_rumah_va integer not null,
  status public.recommendation_status not null default 'ok',
  created_at timestamptz not null default now(),
  constraint recommendations_budget_positif check (budget > 0),
  constraint recommendations_jarak_positif check (jarak_harian_km > 0),
  constraint recommendations_penumpang_valid check (penumpang between 1 and 7),
  constraint recommendations_daya_valid check (daya_rumah_va > 0)
);

create index if not exists recommendations_user_created_idx on public.recommendations (user_id, created_at desc);

-- recommendation_items (maks 3 per rekomendasi)
create table if not exists public.recommendation_items (
  id uuid primary key default gen_random_uuid(),
  recommendation_id uuid not null references public.recommendations (id) on delete cascade,
  model_id uuid not null references public.car_models (id) on delete restrict,
  rank integer not null,
  skor_total numeric(5,2) not null,
  skor_budget integer not null,
  skor_jarak integer not null,
  skor_penumpang integer not null,
  skor_daya integer not null,
  flags text[] not null default '{}',
  alasan text,
  sumber_alasan public.alasan_sumber not null default 'template',
  created_at timestamptz not null default now(),
  constraint recommendation_items_rank_valid check (rank between 1 and 3),
  constraint recommendation_items_skor_valid check (
    skor_total between 0 and 100
    and skor_budget between 0 and 100
    and skor_jarak between 0 and 100
    and skor_penumpang between 0 and 100
    and skor_daya between 0 and 100
  ),
  constraint recommendation_items_unique_rank unique (recommendation_id, rank),
  constraint recommendation_items_unique_model unique (recommendation_id, model_id)
);

create index if not exists recommendation_items_model_idx on public.recommendation_items (model_id);

-- bookings
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  model_id uuid not null references public.car_models (id) on delete restrict,
  dealer_id uuid not null references public.dealers (id) on delete restrict,
  tanggal date not null,
  slot time not null,
  status public.booking_status not null default 'diajukan',
  catatan text,
  -- SENGAJA TANPA DEFAULT: server wajib mengisi dari checkbox consent (harus true).
  consent_followup boolean not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint bookings_consent_wajib_true check (consent_followup = true)
);

-- Kapasitas 1 booking aktif per (dealer, tanggal, slot).
create unique index if not exists bookings_active_slot_uidx
  on public.bookings (dealer_id, tanggal, slot)
  where status in ('diajukan', 'dikonfirmasi');

create index if not exists bookings_user_idx on public.bookings (user_id, created_at desc);
create index if not exists bookings_dealer_tanggal_idx on public.bookings (dealer_id, tanggal);

-- booking_status_history
create table if not exists public.booking_status_history (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id) on delete cascade,
  status_lama public.booking_status,
  status_baru public.booking_status not null,
  diubah_oleh uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists booking_status_history_booking_idx
  on public.booking_status_history (booking_id, created_at);

-- chat_sessions
create table if not exists public.chat_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  judul text,
  consent_followup boolean not null default false,
  consented_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists chat_sessions_user_idx on public.chat_sessions (user_id, created_at desc);

-- chat_messages
create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.chat_sessions (id) on delete cascade,
  role public.chat_role not null,
  isi text not null,
  sumber jsonb,
  kategori_jawaban public.kategori_jawaban,
  latency_ms integer,
  token_usage jsonb,
  created_at timestamptz not null default now(),
  constraint chat_messages_isi_not_blank check (btrim(isi) <> ''),
  constraint chat_messages_user_tanpa_kategori check (
    role = 'assistant' or kategori_jawaban is null
  )
);

create index if not exists chat_messages_session_idx on public.chat_messages (session_id, created_at);

-- sales_requests (permintaan "Minta dihubungi sales" — dealer wajib)
create table if not exists public.sales_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  dealer_id uuid not null references public.dealers (id) on delete restrict,
  session_id uuid references public.chat_sessions (id) on delete set null,
  -- SENGAJA TANPA DEFAULT: server wajib mengisi true.
  consent_followup boolean not null,
  status public.sales_request_status not null default 'baru',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint sales_requests_consent_wajib_true check (consent_followup = true)
);

create index if not exists sales_requests_user_idx on public.sales_requests (user_id, created_at desc);
create index if not exists sales_requests_dealer_idx on public.sales_requests (dealer_id, status);

-- concerns (1 baris per pengguna; hanya bila consent)
create table if not exists public.concerns (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles (id) on delete cascade,
  kategori_utama public.kategori_keraguan not null default 'lainnya',
  kategori_lain text[] not null default '{}',
  tingkat_minat public.tingkat_minat not null,
  alasan text,
  confidence numeric(4,3),
  sumber_data text[] not null default '{}',
  status public.concern_status not null default 'terklasifikasi',
  model_version text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint concerns_confidence_valid check (confidence is null or confidence between 0 and 1),
  constraint concerns_kategori_lain_valid check (
    kategori_lain <@ array['baterai', 'charging_jarak', 'purnajual_jual_kembali', 'harga', 'lainnya']::text[]
  ),
  constraint concerns_sumber_data_valid check (
    sumber_data <@ array['chat', 'rekomendasi', 'booking', 'permintaan_sales']::text[]
  )
);

create index if not exists concerns_tingkat_minat_idx on public.concerns (tingkat_minat);
create index if not exists concerns_kategori_utama_idx on public.concerns (kategori_utama);

-- notifications
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  tipe public.notification_type not null,
  judul text not null,
  isi text not null,
  link text,
  dibaca boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists notifications_user_idx on public.notifications (user_id, dibaca, created_at desc);

-- documents
create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  judul text not null,
  url_sumber text not null,
  kategori text not null,
  tanggal_ambil date not null,
  isi_markdown text not null,
  aktif boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint documents_judul_not_blank check (btrim(judul) <> ''),
  constraint documents_url_not_blank check (btrim(url_sumber) <> ''),
  constraint documents_kategori_not_blank check (btrim(kategori) <> '')
);

create index if not exists documents_aktif_idx on public.documents (aktif);
create index if not exists documents_judul_trgm_idx on public.documents using gin (judul gin_trgm_ops);

-- document_chunks (tanpa kolom embedding)
create table if not exists public.document_chunks (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.documents (id) on delete cascade,
  urutan integer not null,
  isi text not null,
  token_count integer,
  tsv tsvector generated always as (to_tsvector('simple'::regconfig, coalesce(isi, ''))) stored,
  created_at timestamptz not null default now(),
  constraint document_chunks_urutan_valid check (urutan >= 0),
  constraint document_chunks_unique_urutan unique (document_id, urutan)
);

create index if not exists document_chunks_tsv_idx on public.document_chunks using gin (tsv);
create index if not exists document_chunks_isi_trgm_idx on public.document_chunks using gin (isi gin_trgm_ops);
create index if not exists document_chunks_document_idx on public.document_chunks (document_id, urutan);

-- events (funnel KPI)
create table if not exists public.events (
  id bigserial primary key,
  user_id uuid references public.profiles (id) on delete set null,
  anon_id text,
  name text not null,
  props jsonb not null default '{}',
  created_at timestamptz not null default now(),
  constraint events_name_not_blank check (btrim(name) <> '')
);

create index if not exists events_name_created_idx on public.events (name, created_at desc);
create index if not exists events_created_idx on public.events (created_at desc);

-- ---------------------------------------------------------------------------
-- Trigger updated_at (fungsi public.set_updated_at sudah dibuat di migrasi car_models)
-- ---------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array[
    'dealers', 'profiles', 'bookings', 'chat_sessions',
    'sales_requests', 'concerns', 'documents'
  ]
  loop
    execute format('drop trigger if exists %I_set_updated_at on public.%I', t, t);
    execute format(
      'create trigger %I_set_updated_at before update on public.%I for each row execute function public.set_updated_at()',
      t, t
    );
  end loop;
end $$;

-- Profil otomatis saat user auth baru dibuat (default pembeli).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, nama, email, telepon, role)
  values (
    new.id,
    coalesce(nullif(btrim(new.raw_user_meta_data ->> 'nama'), ''), split_part(coalesce(new.email, 'pengguna'), '@', 1)),
    coalesce(new.email, ''),
    null,
    'pembeli'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Helper RLS (security definer agar tidak rekursif terhadap RLS profiles)
-- ---------------------------------------------------------------------------
create or replace function public.current_app_role()
returns public.user_role
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid()
$$;

create or replace function public.my_dealer_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select dealer_id from public.profiles where id = auth.uid()
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select role = 'admin' from public.profiles where id = auth.uid()), false)
$$;

-- True bila p_user adalah prospek ber-consent milik dealer sales yang sedang login:
-- punya booking ber-consent di dealer tsb ATAU sales_requests ke dealer tsb.
create or replace function public.is_prospect_of_current_sales(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    public.my_dealer_id() is not null
    and (
      exists (
        select 1
        from public.bookings b
        where b.user_id = p_user
          and b.dealer_id = public.my_dealer_id()
          and b.consent_followup = true
      )
      or exists (
        select 1
        from public.sales_requests sr
        where sr.user_id = p_user
          and sr.dealer_id = public.my_dealer_id()
          and sr.consent_followup = true
      )
    )
$$;

-- Cegah non-admin mengubah role/dealer_id miliknya sendiri lewat update langsung.
create or replace function public.prevent_profile_privilege_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (new.role is distinct from old.role or new.dealer_id is distinct from old.dealer_id)
     and auth.uid() is not null
     and not public.is_admin()
  then
    raise exception 'Role dan dealer hanya dapat diubah oleh admin';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_prevent_privilege_change on public.profiles;
create trigger profiles_prevent_privilege_change
  before update on public.profiles
  for each row execute function public.prevent_profile_privilege_change();

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.dealers enable row level security;
alter table public.profiles enable row level security;
alter table public.recommendations enable row level security;
alter table public.recommendation_items enable row level security;
alter table public.bookings enable row level security;
alter table public.booking_status_history enable row level security;
alter table public.chat_sessions enable row level security;
alter table public.chat_messages enable row level security;
alter table public.sales_requests enable row level security;
alter table public.concerns enable row level security;
alter table public.notifications enable row level security;
alter table public.documents enable row level security;
alter table public.document_chunks enable row level security;
alter table public.events enable row level security;

-- dealers
drop policy if exists "dealers_select_aktif" on public.dealers;
create policy "dealers_select_aktif" on public.dealers
  for select to anon, authenticated using (aktif = true);

drop policy if exists "dealers_admin_all" on public.dealers;
create policy "dealers_admin_all" on public.dealers
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- car_models: policy select aktif sudah ada di migrasi sebelumnya; tambah admin all.
drop policy if exists "car_models_admin_all" on public.car_models;
create policy "car_models_admin_all" on public.car_models
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- profiles
drop policy if exists "profiles_select_own_admin" on public.profiles;
create policy "profiles_select_own_admin" on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_admin());

drop policy if exists "profiles_select_sales" on public.profiles;
create policy "profiles_select_sales" on public.profiles
  for select to authenticated using (
    public.current_app_role() = 'sales'
    and (dealer_id = public.my_dealer_id() or public.is_prospect_of_current_sales(id))
  );

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "profiles_admin_all" on public.profiles;
create policy "profiles_admin_all" on public.profiles
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- recommendations
drop policy if exists "recommendations_select" on public.recommendations;
create policy "recommendations_select" on public.recommendations
  for select to authenticated using (
    user_id = auth.uid()
    or public.is_admin()
    or (public.current_app_role() = 'sales' and public.is_prospect_of_current_sales(user_id))
  );

drop policy if exists "recommendations_insert_own" on public.recommendations;
create policy "recommendations_insert_own" on public.recommendations
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "recommendations_admin_all" on public.recommendations;
create policy "recommendations_admin_all" on public.recommendations
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- recommendation_items
drop policy if exists "recommendation_items_select" on public.recommendation_items;
create policy "recommendation_items_select" on public.recommendation_items
  for select to authenticated using (
    exists (
      select 1 from public.recommendations r
      where r.id = recommendation_id
        and (
          r.user_id = auth.uid()
          or public.is_admin()
          or (public.current_app_role() = 'sales' and public.is_prospect_of_current_sales(r.user_id))
        )
    )
  );

drop policy if exists "recommendation_items_insert_own" on public.recommendation_items;
create policy "recommendation_items_insert_own" on public.recommendation_items
  for insert to authenticated with check (
    exists (
      select 1 from public.recommendations r
      where r.id = recommendation_id and r.user_id = auth.uid()
    )
  );

drop policy if exists "recommendation_items_admin_all" on public.recommendation_items;
create policy "recommendation_items_admin_all" on public.recommendation_items
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- bookings
drop policy if exists "bookings_select" on public.bookings;
create policy "bookings_select" on public.bookings
  for select to authenticated using (
    user_id = auth.uid()
    or public.is_admin()
    or (public.current_app_role() = 'sales' and dealer_id = public.my_dealer_id())
  );

drop policy if exists "bookings_insert_own" on public.bookings;
create policy "bookings_insert_own" on public.bookings
  for insert to authenticated with check (
    user_id = auth.uid() and consent_followup = true and status = 'diajukan'
  );

drop policy if exists "bookings_update_related" on public.bookings;
create policy "bookings_update_related" on public.bookings
  for update to authenticated
  using (
    user_id = auth.uid()
    or public.is_admin()
    or (public.current_app_role() = 'sales' and dealer_id = public.my_dealer_id())
  )
  with check (
    user_id = auth.uid()
    or public.is_admin()
    or (public.current_app_role() = 'sales' and dealer_id = public.my_dealer_id())
  );

-- booking_status_history
drop policy if exists "booking_status_history_select" on public.booking_status_history;
create policy "booking_status_history_select" on public.booking_status_history
  for select to authenticated using (
    exists (
      select 1 from public.bookings b
      where b.id = booking_id
        and (
          b.user_id = auth.uid()
          or public.is_admin()
          or (public.current_app_role() = 'sales' and b.dealer_id = public.my_dealer_id())
        )
    )
  );

drop policy if exists "booking_status_history_insert" on public.booking_status_history;
create policy "booking_status_history_insert" on public.booking_status_history
  for insert to authenticated with check (
    exists (
      select 1 from public.bookings b
      where b.id = booking_id
        and (
          b.user_id = auth.uid()
          or public.is_admin()
          or (public.current_app_role() = 'sales' and b.dealer_id = public.my_dealer_id())
        )
    )
  );

-- chat_sessions
drop policy if exists "chat_sessions_select" on public.chat_sessions;
create policy "chat_sessions_select" on public.chat_sessions
  for select to authenticated using (
    user_id = auth.uid()
    or public.is_admin()
    or (
      public.current_app_role() = 'sales'
      and consent_followup = true
      and public.is_prospect_of_current_sales(user_id)
    )
  );

drop policy if exists "chat_sessions_insert_own" on public.chat_sessions;
create policy "chat_sessions_insert_own" on public.chat_sessions
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "chat_sessions_update_own" on public.chat_sessions;
create policy "chat_sessions_update_own" on public.chat_sessions
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "chat_sessions_admin_all" on public.chat_sessions;
create policy "chat_sessions_admin_all" on public.chat_sessions
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- chat_messages
drop policy if exists "chat_messages_select" on public.chat_messages;
create policy "chat_messages_select" on public.chat_messages
  for select to authenticated using (
    exists (
      select 1 from public.chat_sessions s
      where s.id = session_id
        and (
          s.user_id = auth.uid()
          or public.is_admin()
          or (
            public.current_app_role() = 'sales'
            and s.consent_followup = true
            and public.is_prospect_of_current_sales(s.user_id)
          )
        )
    )
  );

drop policy if exists "chat_messages_insert_own" on public.chat_messages;
create policy "chat_messages_insert_own" on public.chat_messages
  for insert to authenticated with check (
    exists (
      select 1 from public.chat_sessions s
      where s.id = session_id and s.user_id = auth.uid()
    )
  );

drop policy if exists "chat_messages_admin_all" on public.chat_messages;
create policy "chat_messages_admin_all" on public.chat_messages
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- sales_requests
drop policy if exists "sales_requests_select" on public.sales_requests;
create policy "sales_requests_select" on public.sales_requests
  for select to authenticated using (
    user_id = auth.uid()
    or public.is_admin()
    or (public.current_app_role() = 'sales' and dealer_id = public.my_dealer_id())
  );

drop policy if exists "sales_requests_insert_own" on public.sales_requests;
create policy "sales_requests_insert_own" on public.sales_requests
  for insert to authenticated with check (
    user_id = auth.uid() and consent_followup = true and dealer_id is not null
  );

drop policy if exists "sales_requests_update_sales_dealer" on public.sales_requests;
create policy "sales_requests_update_sales_dealer" on public.sales_requests
  for update to authenticated
  using (
    public.is_admin()
    or (public.current_app_role() = 'sales' and dealer_id = public.my_dealer_id())
  )
  with check (
    public.is_admin()
    or (public.current_app_role() = 'sales' and dealer_id = public.my_dealer_id())
  );

drop policy if exists "sales_requests_admin_all" on public.sales_requests;
create policy "sales_requests_admin_all" on public.sales_requests
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- concerns
drop policy if exists "concerns_select" on public.concerns;
create policy "concerns_select" on public.concerns
  for select to authenticated using (
    user_id = auth.uid()
    or public.is_admin()
    or (public.current_app_role() = 'sales' and public.is_prospect_of_current_sales(user_id))
  );

drop policy if exists "concerns_admin_all" on public.concerns;
create policy "concerns_admin_all" on public.concerns
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- notifications
drop policy if exists "notifications_select_own_admin" on public.notifications;
create policy "notifications_select_own_admin" on public.notifications
  for select to authenticated using (user_id = auth.uid() or public.is_admin());

drop policy if exists "notifications_update_own" on public.notifications;
create policy "notifications_update_own" on public.notifications
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "notifications_admin_all" on public.notifications;
create policy "notifications_admin_all" on public.notifications
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- documents
drop policy if exists "documents_select_aktif" on public.documents;
create policy "documents_select_aktif" on public.documents
  for select to anon, authenticated using (aktif = true);

drop policy if exists "documents_admin_all" on public.documents;
create policy "documents_admin_all" on public.documents
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- document_chunks
drop policy if exists "document_chunks_select_aktif" on public.document_chunks;
create policy "document_chunks_select_aktif" on public.document_chunks
  for select to anon, authenticated using (
    exists (
      select 1 from public.documents d
      where d.id = document_id and d.aktif = true
    )
  );

drop policy if exists "document_chunks_admin_all" on public.document_chunks;
create policy "document_chunks_admin_all" on public.document_chunks
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- events (insert hanya lewat server/service role)
drop policy if exists "events_select_admin" on public.events;
create policy "events_select_admin" on public.events
  for select to authenticated using (public.is_admin());

drop policy if exists "events_admin_all" on public.events;
create policy "events_admin_all" on public.events
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- Grant fungsi helper ke role Supabase
-- ---------------------------------------------------------------------------
grant execute on function public.current_app_role() to authenticated;
grant execute on function public.my_dealer_id() to authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_prospect_of_current_sales(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Grant standar Supabase (akses tetap dibatasi RLS di atas)
-- ---------------------------------------------------------------------------
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to anon, authenticated, service_role;
grant usage, select on all sequences in schema public to anon, authenticated, service_role;
