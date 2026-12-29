# Dokumen RAG — belum dikumpulkan

Folder ini adalah **placeholder**. Dokumen resmi untuk RAG (12–20 file Markdown dari halaman resmi vinfastauto.id) **belum dikumpulkan**.

Status:
- `models.json` — 9 model, sudah terverifikasi user (boleh diperbaiki menyusul).
- `dealers.json` — 4 dealer **dummy simulasi** (placeholder berlabel), bukan data dealer resmi.
- `documents/*.md` — **belum ada**. Saat dokumen resmi dikumpulkan, satu file per dokumen dengan front matter:

```yaml
---
judul: "..."
url_sumber: "https://vinfastauto.id/..."
kategori: "model | harga | garansi | charging | faq | promo"
tanggal_ambil: "YYYY-MM-DD"
---
```

`scripts/seed.ts` akan mengimpor file `.md` di folder ini bila tersedia. Jangan menaruh dokumen karangan.
