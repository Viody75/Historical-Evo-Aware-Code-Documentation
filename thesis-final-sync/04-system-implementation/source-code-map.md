# Source Code Map

| Research concern | Source paths |
|---|---|
| Normalized contracts | `app/history-viewer/types.ts` |
| Acquisition/normalization | `server/GitHubIngestionService.ts`, `lib/GitHubHistoryApi.ts` |
| Snapshots | `server/SnapshotWorkspaceStore.ts`, `server/IngestionWorkspaceStore.ts` |
| Function granularity | `lib/functionGranularity.ts` |
| Metrics/seeds | `lib/issueAnalysis.ts`, `lib/changeSignificanceRules.ts` |
| Retrieval | `server/RagDocumentBuilder.ts`, `server/PostgresHistoryStore.ts` |
| LLM/validation | `server/SnapshotSummaryService.ts`, `lib/evidenceValidation.ts` |
| Visualization | `components/FunctionEvolutionExplorer.tsx`, `components/EvolutionTimelineViewer.tsx` |
| Evaluation | `server/RationaleEvaluationService.ts`, `scripts/evaluate-rationales.py` |
| HTTP integration | `app/api/**/route.ts` |
| Verification fixture | `tests/function-granularity.test.ts` |
