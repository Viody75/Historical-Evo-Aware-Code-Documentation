# Reproducibilitas Evaluasi

Artefak yang cukup untuk meninjau ulang input/output tersedia per snapshot. Perintah evaluator terdokumentasi di `docs/rationale-evaluation.md`. Reproduksi yang kuat tetap memerlukan environment Python kompatibel, dependency yang sama, model encoder/cache yang sama, serta input JSON yang tidak berubah.

Hal yang wajib dicatat pada rerun baru:

- commit aplikasi dan `summarySchemaVersion`;
- snapshot ID serta hash ground truth/generated comparison;
- model generasi dan prompt/schema;
- `bert-score`, PyTorch, transformers, dan encoder model/hash;
- opsi language, IDF, rescaling, device, dan random/environment details;
- apakah function-granularity context aktif;
- koreksi manual pada silver ground truth.

Pekerjaan ini tidak menjalankan ulang BERTScore dan tidak menimpa artefak lama.
