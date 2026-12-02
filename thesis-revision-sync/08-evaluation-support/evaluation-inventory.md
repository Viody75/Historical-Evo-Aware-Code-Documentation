# Inventaris Evaluasi

Repository memiliki evaluator `scripts/evaluate-rationales.py`, dependency `bert-score==0.3.13`, dokumentasi protokol, endpoint/UI, dan empat artefak per snapshot: `ground-truth.json`, `generated-comparison.json`, `metrics.json`, serta `quantitative-testing.json`.

Tiga dataset aktual tersedia, masing-masing tiga PR (total sembilan). Seluruh `metrics.json` menandai engine `bert-score`, language `en`, `modelType=null`, dan `rescaleWithBaseline=false`. Macro F1 yang tersimpan: VS Code `0.8274332682`, Node.js `0.7922158241`, dan Next.js `0.8047319253`.

Ground truth disebut `raw-github-evidence-proxy`/silver ground truth dan bukan anotasi manusia final. Unit utama satu PR; candidate adalah gabungan generated claims, reference adalah `referenceRationale`, dan agregasi adalah macro average antar-PR. Evaluator juga mencatat discussion utilization, bukan factual correctness atau rationale completeness.

Semua artefak tersebut dibuat sebelum function-granularity revision dan tidak diregenerasi pada pekerjaan ini.
