# Data Model

The conceptual model is snapshot-oriented. `HistoricalExportPayload` owns issues; issues own discussions and commits; commits own file patches. Deterministic analysis adds function identities, versions, changes, and lineages without mutating original history. Generated summaries reference original evidence using typed strings.

Primary logical keys: repository full name; snapshot ID; PR number; commit SHA; discussion type+GitHub ID; commit+filename; deterministic function/change/version IDs; RAG document ID. PostgreSQL constraints implement repository, snapshot, issue, run, summary, AST, and RAG ownership. Some conceptual links (for example issue↔commit and evidence ref↔source object) are represented by join rows or reference strings rather than foreign keys.

`functionId` is intentionally not a database primary key in the current schema; function artifacts live in summary JSON/snapshot outputs.
