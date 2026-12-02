# 10. Model Data Inti

```mermaid
erDiagram
  PULL_REQUEST ||--o{ COMMIT : contains
  PULL_REQUEST ||--o{ DISCUSSION : has
  COMMIT ||--o{ PATCH_HUNK : changes
  PATCH_HUNK ||--o| FUNCTION_CHANGE : maps_to
  FUNCTION_CHANGE }o--o| FUNCTION_IDENTITY : versions
  FUNCTION_CHANGE ||--o{ CHANGE_SEED : classified_as
  CHANGE_SEED ||--o{ EVIDENCE_REF : cites
  RAG_DOCUMENT ||--o{ EVIDENCE_REF : preserves
```

Ini adalah model konseptual yang sesuai kontrak JSON. Yang terimplementasi sebagai tabel database adalah dokumen RAG dan metadata terkait; function identity/change belum dinormalisasi menjadi tabel baru.
