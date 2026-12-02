# Final Architecture (4+1 Views)

## Scenario (+1)

The researcher triggers ingestion or opens a stored snapshot; a developer inspects a logical function, its commit chronology, rationale, and evidence; an external scheduler/webhook can trigger the same ingestion service; evaluation compares generated narratives with a reviewed reference.

## Logical view

The central domain objects are PR, discussion, commit, code change/patch, function identity, function version, function change, lineage, deterministic seed, retrieved document, generated summary, and evidence reference.

## Process view

Acquisition → normalization → snapshot → deterministic analysis → RAG indexing/retrieval → structured LLM generation → evidence sanitization → persistence → visualization. Optional failures in summary/DB are reported without discarding a successfully created snapshot.

## Development view

- `app/page.tsx` and `app/history-viewer/components/*`: presentation.
- `app/api/**/route.ts`: HTTP boundary.
- `lib/functionGranularity.ts`, `issueAnalysis.ts`, `evidenceValidation.ts`: deterministic domain logic.
- `server/GitHubIngestionService.ts`, `SnapshotSummaryService.ts`: orchestration.
- workspace stores and `PostgresHistoryStore.ts`: persistence.

## Physical view

Browser ↔ Next.js Node runtime ↔ snapshot filesystem/PostgreSQL; new acquisition connects to GitHub; narrative generation connects to OpenAI. Production multi-instance deployment requires shared durable snapshot storage. See diagrams 13 and 14.
