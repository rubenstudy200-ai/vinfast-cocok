-- Retrieval leksikal untuk chatbot RAG (PRD 5.2, Langkah 6).
-- Tanpa embedding / kolom vektor. Memakai document_chunks.tsv (tsvector
-- generated, konfigurasi 'simple') + pg_trgm yang sudah dibuat di
-- 20261229000200_core_schema.sql.
--
-- Query dibentuk aplikasi sebagai kata kunci OR tanpa stopword, mis.
--   'kalau | mau | beli | vf | 5 | harganya | berapa | ya'
-- lalu dikirim ke p_tsquery. Peringkat: ts_rank menurun, lalu pg_trgm
-- similarity menurun. Skor gabungan = ts_rank + 0.5 * similarity
-- (bobot 0.5 harus sama dengan RAG_TRGM_WEIGHT di lib/rag/constants.ts).

create or replace function public.match_document_chunks(
  p_query text,
  p_tsquery text,
  p_limit integer default 5
)
returns table (
  chunk_id uuid,
  document_id uuid,
  judul text,
  url_sumber text,
  kategori text,
  tanggal_ambil date,
  urutan integer,
  isi text,
  ts_rank real,
  trgm_similarity real,
  skor real
)
language sql
stable
security invoker
set search_path = public, extensions
as $$
  with q as (
    select to_tsquery('simple'::regconfig, p_tsquery) as tsq
  ),
  scored as (
    select
      c.id as chunk_id,
      d.id as document_id,
      d.judul,
      d.url_sumber,
      d.kategori,
      d.tanggal_ambil,
      c.urutan,
      c.isi,
      ts_rank(c.tsv, q.tsq) as ts_rank,
      greatest(
        similarity(d.judul, p_query),
        similarity(c.isi, p_query)
      ) as trgm_similarity
    from public.document_chunks c
    join public.documents d on d.id = c.document_id
    cross join q
    -- Tanpa filter kecocokan di SQL: ts_rank = 0 untuk chunk tanpa kecocokan
    -- leksikal, dan ambang skor (RAG_MIN_SCORE) diterapkan aplikasi.
    where d.aktif = true
  )
  select
    s.chunk_id,
    s.document_id,
    s.judul,
    s.url_sumber,
    s.kategori,
    s.tanggal_ambil,
    s.urutan,
    s.isi,
    s.ts_rank,
    s.trgm_similarity,
    (s.ts_rank + 0.5::real * s.trgm_similarity) as skor
  from scored s
  order by s.ts_rank desc, s.trgm_similarity desc, s.urutan asc, s.chunk_id asc
  limit least(greatest(coalesce(p_limit, 5), 1), 20);
$$;

-- Fungsi ini hanya untuk pengguna login (chatbot pembeli). RLS tetap berlaku
-- karena security invoker; anon tidak diberi akses eksekusi.
revoke all on function public.match_document_chunks(text, text, integer) from public;
grant execute on function public.match_document_chunks(text, text, integer) to authenticated, service_role;
