# PostgreSQL Schema

Actual DDL is in `PostgresHistoryStore.ensureSchema`.

| Table | Key | Main relations / role |
|---|---|---|
| repositories | bigserial, unique full_name | root ownership |
| snapshots | text ID | FK repository; paths and raw JSON |
| ingestion_runs | text ID | FK repository/snapshot; status and error |
| issues | repo+issue unique | normalized PR data |
| discussion_entries | repo+issue+type+github_id unique | historical discussion |
| commits | repo+SHA unique | revision data |
| issue_commits | composite PK | logical PR–commit join |
| code_changes | repo+commit+filename unique | patch evidence |
| issue_summaries | repo+issue+snapshot unique | generated summary and source fingerprint |
| summary_what_changed | bigserial | generated claims and refs |
| summary_change_contrast | bigserial | before/after/rationale |
| summary_significance_flags | bigserial | deterministic labels |
| snapshot_ast_artifacts | snapshot PK | history tree JSON |
| rag_documents | text ID | chunk text, refs, metadata, generated weighted tsvector |

GIN indexes support `search_vector`; other indexes support issue, commit, filename, significance, and snapshot queries. Evidence arrays are not foreign keys and must be validated by application logic.
