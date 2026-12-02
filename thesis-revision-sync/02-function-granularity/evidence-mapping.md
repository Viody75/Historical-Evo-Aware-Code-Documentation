# Pemetaan Bukti

Setiap function change menyimpan referensi patch dan hunk. Seed LLM tetap memakai referensi patch yang telah didukung validator, sedangkan `affectedHunks` menyediakan lokasi yang lebih presisi.

| Scope | Contoh | Penggunaan |
|---|---|---|
| PR | `issue:95065` | tujuan umum dan latar belakang |
| Discussion | `review_comment:<id>` | keputusan atau alasan yang dinyatakan manusia |
| Commit | `commit:<sha>` | maksud yang dinyatakan pada pesan commit |
| File patch | `patch:<sha>:<file>` | observasi perubahan kode |
| Diff hunk | suffix `:hunk:<index>` | lokasi perubahan individual |

Patch membuktikan apa yang berubah, tetapi tidak otomatis membuktikan alasan penulis. Karena itu seed deterministik memakai `evidenceSource=patch_excerpt`; alasan historis tingkat fungsi baru boleh diklaim ketika discussion/commit secara eksplisit mengarah ke scope terkait. Jika hubungan hanya mungkin, laporan harus memakai label `inferred` atau scope yang lebih luas.
