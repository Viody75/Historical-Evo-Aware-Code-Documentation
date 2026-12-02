# Analisis Deterministik

Metrik (`discussionCount`, `commitCount`, `fileChangedCount`, `codeChangeCount`, additions, deletions, hunkCount) dan ukuran small/medium/large dihitung tanpa LLM pada `issueAnalysis.ts`.

Ukuran memakai weighted scope: `files×3 + commits×2 + hunks + ceil(churn/40)`. Large dipilih ketika score ≥24 atau salah satu batas besar terpenuhi; medium ketika score ≥10 atau batas menengah terpenuhi. Threshold adalah aturan lokal untuk konsistensi dan triage, bukan ukuran kualitas atau signifikansi semantik.

Klasifikasi jenis/signifikansi menggunakan tabel aturan `changeSignificanceRules.ts`. Klasifikasi ini menunjukkan potensi dampak bentuk perubahan; LLM hanya menyusun penjelasan before/after dan rationale. Keterbatasan regex tetap dicatat melalui status/confidence.
