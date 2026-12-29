# Dokumen RAG

Folder ini berisi **12 dokumen resmi** untuk RAG chatbot (satu file Markdown per dokumen, dengan front matter):

- Model: `model-vf3.md`, `model-vf5.md`, `model-vfe34.md`, `model-vf6.md`, `model-vf7.md`, `model-vfmpv7.md`, `model-limo-green.md`
- Harga: `harga.md`
- Garansi & purnajual: `garansi-baterai.md`, `rvg-nilai-jual-kembali.md`
- Promo: `promo.md`
- Perawatan/FAQ: `perawatan-baterai.md`

Format front matter:

```yaml
---
judul: "..."
url_sumber: "https://vinfastauto.id/..."
kategori: "model | harga | garansi | charging | faq | promo"
tanggal_ambil: "YYYY-MM-DD"
---
```

## Impor ke database & indeks

```bash
npm run import:documents   # impor/perbarui dokumen + chunk + indeks (tanpa reset data lain)
```

Alternatif: `npm run seed` juga membaca folder ini, tetapi seed penuh akan mengatur ulang seluruh data dummy.

Jangan menaruh dokumen karangan. Field yang tidak tersedia di sumber resmi ditulis apa adanya sebagai "belum tersedia" dan tidak ditebak.
