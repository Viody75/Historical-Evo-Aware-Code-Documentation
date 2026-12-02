# Function Evidence Mapping

Each deterministic seed retains `changeId`, `functionId`, before/after version IDs, file, affected hunk, snippets, classification, commit IDs, and patch refs. `findCandidateDiscussionEvidence` routes non-bot review text only when it has a same-file, explicit function mention, or file mention; same-commit proximity alone is insufficient.

Evidence scope values are `pull_request`, `commit`, `file`, `function`, `diff_hunk`, and `unresolved`. The LLM may describe a rationale, but it cannot replace deterministic IDs or significance. `mergeChangeContrastEntries` filters rationale refs through the original-evidence allow-list and falls back to seed evidence when no valid rationale reference remains.

Important boundary: structural reference validation prevents invented IDs; it does not prove semantic entailment. Human review remains required for claim validity.
