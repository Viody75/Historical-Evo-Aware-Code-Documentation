# Module Responsibilities

| Module | Responsibility |
|---|---|
| `GitHubIngestionService.ts` | Select/hydrate merged PRs, normalize, merge, snapshot, optionally summarize and persist |
| `SnapshotWorkspaceStore.ts` | Create/list/read snapshots, clone repo, save/load summary and AST artifacts |
| `IngestionWorkspaceStore.ts` | Incremental manifest and cumulative normalized history |
| `functionGranularity.ts` | Hunk parsing, function mapping, versions, change IDs, lineage |
| `issueAnalysis.ts` | Metrics, size, change-type seed inference |
| `changeSignificanceRules.ts` | Fixed category→group/significance/reason table |
| `RagDocumentBuilder.ts` | Evidence-document construction and overlapping chunking |
| `PostgresHistoryStore.ts` | Schema, transactional persistence, full-text retrieval, extension queries |
| `SnapshotSummaryService.ts` | Temporal query, prompt packs, Responses API, adaptive batches, sanitization, output |
| `evidenceValidation.ts` | Discussion routing, evidence allow-list and fallback |
| `RationaleEvaluationService.ts` | Raw-evidence proxy, generated comparison, Python evaluator orchestration |
| `FunctionEvolutionExplorer.tsx` | Grouped mapped/unresolved functions, search, chronology, diff-highlighted snippets, timeline navigation |
| `EvolutionTimelineViewer.tsx` | PR/commit journey, discussion/rationale/contrast, changed-file tree and patch focus |
