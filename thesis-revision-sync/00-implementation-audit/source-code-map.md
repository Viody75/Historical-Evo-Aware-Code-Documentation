# Baseline Source Code Map

| Area | Source | Main symbol / range | Purpose |
| --- | --- | --- | --- |
| Domain contracts | `app/history-viewer/types.ts` | `Historical*`, `Summary*`, snapshot and RAG interfaces | Kontrak lintas UI, service, file, dan database |
| Browser GitHub adapter | `app/history-viewer/lib/GitHubHistoryApi.ts` | `GitHubHistoryApi` | Proxy calls, hydration, snapshot/summary/evaluation calls |
| Server ingestion | `app/history-viewer/server/GitHubIngestionService.ts` | `GitHubIngestionService`, `buildHistoricalIssue()` sekitar baris 173–470 | Seleksi merged PR, hydration, snapshot, summary, persistence |
| Workspace cumulative | `app/history-viewer/server/IngestionWorkspaceStore.ts` | `IngestionWorkspaceStore` | Manifest dan history kumulatif |
| Snapshot file store | `app/history-viewer/server/SnapshotWorkspaceStore.ts` | `SnapshotWorkspaceStore`, `createSnapshot()` sekitar baris 163 | History file, metadata, shallow clone, artifacts |
| Deterministic metrics | `app/history-viewer/lib/issueAnalysis.ts` | `calculateIssueMetrics()` baris 209, `classifyChangeSize()` baris 258 | Metrik dan size |
| Baseline seed | `app/history-viewer/lib/issueAnalysis.ts` | `inferChangeContrastSeeds()` baris 298 | Klasifikasi baris patch dan agregasi category |
| Significance rules | `app/history-viewer/lib/changeSignificanceRules.ts` | `CHANGE_SIGNIFICANCE_RULES` | Mapping kind → significance/group/reason |
| Summary pipeline | `app/history-viewer/server/SnapshotSummaryService.ts` | `SnapshotSummaryService` baris 876 | Prompt, retrieval, LLM, sanitizer, final artifacts |
| Discussion sanitizer | `SnapshotSummaryService.ts` | `sanitizeDiscussionNarratives()` baris 144 | Validasi non-bot discussion refs |
| Original rationale sanitizer | `SnapshotSummaryService.ts` | `sanitizeOriginalRationaleEvidence()` baris 560 | Allow-list current/past evidence dan fallback |
| Retrospective sanitizer | `SnapshotSummaryService.ts` | `sanitizeRetrospectiveOutcomes()` baris 542 | Future evidence only |
| RAG document builder | `app/history-viewer/server/RagDocumentBuilder.ts` | `buildRagDocuments()` | Chunk issue/discussion/commit/patch/summary |
| PostgreSQL | `app/history-viewer/server/PostgresHistoryStore.ts` | `PostgresHistoryStore`, `searchRagDocuments()` baris 479 | Schema, persistence, FTS, extension API query |
| Evaluation | `app/history-viewer/server/RationaleEvaluationService.ts` | `RationaleEvaluationService` baris 173 | Review state dan Python evaluator |
| Visualization | `app/history-viewer/components/EvolutionTimelineViewer.tsx` | `EvolutionTimelineViewer` | PR/commit timeline dan evidence panels |
| API boundary | `app/api/**/route.ts` | GET/POST handlers | GitHub, snapshot, summary, ingestion, RAG, evaluation, extension |
| Python evaluator | `scripts/evaluate-rationales.py` | CLI entry point | Similarity, completeness, relevance support metrics |

