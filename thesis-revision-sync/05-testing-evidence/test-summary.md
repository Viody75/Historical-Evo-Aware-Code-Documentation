# Ringkasan Pengujian

Delapan dari delapan functional fixture tests lulus. TypeScript, ESLint, validasi JSON/CSV, dan production build dengan Webpack juga lulus. Hasil mengonfirmasi perilaku yang dipersyaratkan pada fixture: pemetaan scope, pemisahan seed, stable identity terbatas, penanganan ambiguity/non-function, dan sanitasi evidence.

HTTP smoke test baseline pada snapshot
`vercel-next-js-2026-11-10T08-05-29-044Z` menemukan marker explorer pada HTML
produksi. Setelah revisi UI, TypeScript, ESLint, functional tests, production
build, dan HTTP smoke test final juga lulus. Regenerasi LLM dicatat terpisah
setelah otorisasi pengiriman evidence ke penyedia eksternal. Regenerasi selesai
dengan HTTP 200: 36/36 change-contrast record memiliki change ID dan metadata
rationale evidence; database persistence serta indexing 60 dokumen RAG berhasil.
Evaluasi baseline tidak dijalankan ulang.

Hasil tidak boleh ditafsirkan sebagai precision/recall function detection pada repository publik. Studi kasus nyata menghasilkan 6 mapped dan 15 unresolved dari 21 hunk; angka tersebut adalah deskripsi satu PR, bukan skor performa.
