# Dampak Revisi terhadap Evaluasi

Revisi mengubah unit seed, prompt context, source fingerprint, dan bentuk summary. Karena candidate rationale dapat berubah, skor lama tidak valid sebagai hasil pipeline baru walaupun dataset PR sama.

Eksperimen lanjutan sebaiknya memakai run baru dengan identifier terpisah dan membandingkan:

1. baseline PR-level pre-revision;
2. revised function-aware context;
3. human-reviewed claim/function evidence alignment.

BERTScore tetap hanya mengukur kemiripan semantik. Evaluasi revisi juga membutuhkan precision/recall mapping fungsi, unresolved rate per bahasa, correctness evidence scope, serta rationale completeness di tingkat function change. Studi kasus #95065 dapat menjadi pilot, tetapi tidak cukup sebagai estimasi populasi.
