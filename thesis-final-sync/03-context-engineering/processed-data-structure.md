# Final Processed Historical Data

The final `GeneratedIssueSummary` combines provenance-separated fields:

| Field | Purpose | Source |
|---|---|---|
| background | Concise PR context | LLM, validated structure |
| discussionNarratives | Human conversation synthesis | LLM; discussion-only refs sanitized |
| whatChanged | High-level changes and rationale | LLM; evidence refs sanitized |
| metrics/changeSize | Scope measurement | deterministic |
| functionChangeInstances | Function/hunk identity | deterministic |
| significanceFlags | Change type/significance seeds | deterministic heuristic |
| changeContrast | Before/after and local rationale | deterministic identity + LLM narrative + ref validation |
| impact/testingVerification | Documentation narrative | LLM |
| retrievalContext | Query, score, time direction, refs | PostgreSQL trace |
| functionLineages | Cross-PR observed chronology | deterministic |

Markdown summaries, `summary/index.json`, `ast-with-rationale.json`, relational rows, and the UI are representations of this processed state. See `examples/processed-historical-data.json`.
