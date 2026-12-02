# Studi Kasus Nyata: vercel/next.js PR #95065

## Pemilihan kasus

PR publik [`vercel/next.js#95065`](https://github.com/vercel/next.js/pull/95065), berjudul *[turbopack] Sort modules in files by path not ID*, dipilih karena memuat masalah terjelaskan, tiga commit, review teknis, perubahan Rust yang terlokalisasi, dan output Historical Autodocs yang sudah tersimpan. GitHub menunjukkan PR ini merged pada 22 Juni 2026 dengan tiga commit. Snapshot lokal diekstrak 10 November 2026.

## Masalah dan keputusan

Deskripsi PR menyatakan sorting berdasarkan chunk item ID menghasilkan urutan yang buruk bagi gzip; path dipilih agar modul serupa berdekatan. Reviewer mengusulkan sort berdasarkan path lalu ID, mempertimbangkan `Ord` pada `AssetIdent`, atau tuple `(path, id)`. Author menyatakan `Ord` pada `AssetIdent` sulit karena `FileSystemPath`, lalu menerapkan tuple/path dan fallback ID. Bukti lengkap berada di `historical-discussion.json` dan URL aslinya.

## Perubahan implementasi

Commit `08d6477…` menambahkan path ke tuple yang dihasilkan `item_code_and_ids`; `80e0c20…` menambahkan ID sebagai fallback dan merapikan penamaan menjadi `CodeModuleIdsAndPaths`; `0df634b…` memperbarui test/snapshot. Before/after aktual tersedia sebagai excerpt, bukan source file lengkap, dan patch aktual tersedia pada `relevant-changes.diff`.

## Hasil pipeline

| Artefak | Hasil aktual |
|---|---|
| Discussion | 9 entri (termasuk 2 bot) |
| Commit | 3 |
| File unik | 11 |
| Add/delete/hunk | 81 / 63 / 21 |
| Ukuran | large menurut rule lokal |
| Function/hunk instances | 21 |
| Mapped / unresolved | 6 / 15 |
| Seed per-instance | 29 |

Dua hunk pada `item_code_and_ids` mendapat logical `functionId` yang sama dan change ID berbeda. Banyak hunk lain tetap unresolved karena header hanya menunjukkan `impl` atau perubahan tipe/module; hasil ini lebih aman daripada mengatribusikannya secara paksa ke fungsi.

## Output LLM dan provenance

`pre-revision-llm-output.json`, `generated-rationale.json`, dan
`documentation-output.md` mempertahankan output LLM sebelum revisi. Output
tersebut menunjukkan kelemahan lama: satu `Statement update` menggabungkan
banyak file/commit. Pada 2 Desember 2026 WITA, pipeline function-aware kemudian
dijalankan ulang dengan `forceRegenerate`. Summary baru menyimpan 28 function
change instances, empat lineage, dan 36 change-contrast rationale; seluruh 36
record memiliki `changeId` dan rationale evidence refs/source/scope. Metadata
run baru tersedia pada `post-revision-generation-manifest.json`, sedangkan
evaluasi lama tidak dijalankan ulang.

Penilaian pada `claim-evidence-audit.csv` bersifat preliminary dan harus ditinjau peneliti; ia bukan anotasi manusia final.

## Kesimpulan demonstrasi

Kasus membuktikan mekanisme baru dapat mempertahankan identitas dua hunk pada fungsi yang sama dan tidak lagi menggabungkan semua kategori hanya berdasarkan label. Kasus ini tidak membuktikan akurasi umum lintas bahasa; 15 unresolved menunjukkan batas heuristik yang harus dilaporkan.
