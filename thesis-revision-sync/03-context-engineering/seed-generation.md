# Pembentukan Seed

Sebelum revisi, map memakai `SummaryChangeKind` sebagai satu-satunya key sehingga kategori sama dari banyak fungsi dapat digabung. Setelah revisi, key internal adalah:

`commitSha + filename + hunkIndex + changeKind`

Seed juga membawa `changeId`, `functionId`, version IDs, nama/signature, mapping status, confidence, file, hunk, snippet before/after, evidence scope, serta referensi patch.

Observasi (patch/hunk), klasifikasi heuristik (jenis/signifikansi), bukti historis (discussion/commit), interpretasi LLM, dan grouping presentasi tetap dipisahkan. Contoh aktual terdapat pada `generated-seed.json`; bukan data contoh buatan.
