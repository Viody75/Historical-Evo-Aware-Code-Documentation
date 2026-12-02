# Indeks Diagram Ringkas

Seluruh diagram memakai 5–8 elemen utama agar dapat dipahami sekali lihat. Kotak biru menunjukkan proses, hijau menunjukkan data, dan garis putus-putus menunjukkan konsep/fitur yang belum diimplementasikan penuh.

| No. | Diagram | Fokus | Sumber implementasi |
|---|---|---|---|
| 1 | `01-overall-pipeline.md` | pipeline end-to-end | GitHubService, SnapshotService, SnapshotSummaryService |
| 2 | `02-acquisition-normalization.md` | input GitHub menjadi payload normal | GitHubService, types.ts |
| 3 | `03-function-identification.md` | hunk menjadi function change | functionGranularity.ts |
| 4 | `04-function-lineage.md` | identity/version lintas revisi | functionGranularity.ts, types.ts |
| 5 | `05-evidence-relationships.md` | hubungan PR hingga rationale | types.ts, SnapshotSummaryService.ts |
| 6 | `06-seed-generation.md` | seed deterministik per instance | issueAnalysis.ts |
| 7 | `07-postgresql-retrieval.md` | FTS dan temporal context | PostgresHistoryStore.ts |
| 8 | `08-llm-and-validation.md` | context, LLM, sanitizer | SnapshotSummaryService.ts, evidenceValidation.ts |
| 9 | `09-final-data.md` | bentuk final processed data | types.ts, historySummary.ts |
| 10 | `10-data-model.md` | model data inti | types.ts; tabel RAG aktual |

SVG/PNG tidak diekspor karena Mermaid CLI tidak menjadi dependency proyek. Source Mermaid tetap editable dan dapat dirender oleh GitHub/Markdown editor yang mendukung Mermaid.
