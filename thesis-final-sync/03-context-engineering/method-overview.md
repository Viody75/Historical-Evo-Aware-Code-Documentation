# Historical Repo Context Engineering Method

The final pipeline is reproducible from a frozen snapshot:

1. GitHub acquisition mechanism collects merged PR metadata, issue/review comments, commits, and per-commit patches.
2. Data is normalized into `HistoricalExportPayload` and saved as a versioned snapshot.
3. Local deterministic processing calculates metrics, size, change types, significance, function changes, versions, and lineage.
4. Identity-preserving seeds connect classifications to commit/file/hunk/function evidence.
5. Issue, discussion, commit, patch, and saved summary documents are chunked and indexed in PostgreSQL full-text search.
6. Temporal retrieval separates past/current/future context and excludes the current PR from cross-PR search.
7. OpenAI Responses API generates structured narratives; deterministic IDs and labels remain fixed.
8. Sanitizers validate evidence references, discussion provenance, future-outcome use, and structured completeness.
9. Snapshot files, PostgreSQL rows, Markdown, AST-like history tree, and the UI present the processed historical knowledge.

Source orchestration: `GitHubIngestionService.ts`, `SnapshotSummaryService.ts`, `PostgresHistoryStore.ts`, and `SnapshotWorkspaceStore.ts`.
