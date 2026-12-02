# Historical Repo Context Engineering Pipeline

Alur aktual setelah revisi:

1. GitHub issue/PR, discussion, commit, dan patch dinormalisasi menjadi `HistoricalExportPayload`.
2. Teks dibersihkan/truncate saat akan masuk prompt; data mentah snapshot tidak ditimpa.
3. Sistem menghitung metrik dan ukuran perubahan secara deterministik.
4. Patch diurai per hunk, fungsi dipetakan bila cukup bukti, lalu klasifikasi perubahan dibuat per instance.
5. Query temporal dibentuk dan PostgreSQL FTS mengambil dokumen masa lalu/masa depan yang relevan.
6. Context pack memuat metrics, function instances, seeds, discussion, commit/patch excerpts, dan retrieved context.
7. LLM menghasilkan narasi terstruktur; identitas deterministik tidak boleh diubah LLM.
8. Referensi bukti disaring terhadap sumber nyata dan output disimpan sebagai processed historical data.

Pengelompokan kategori pada visualisasi boleh dilakukan setelah tahap ini, tetapi tidak menghapus `changeId` atau evidence mapping individual.
