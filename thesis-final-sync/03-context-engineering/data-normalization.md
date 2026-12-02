# Data Normalization and Cleaning

The original evidence is preserved in `history.json`; prompt-specific cleaning is a separate transformation. This prevents a cleaned context excerpt from replacing the source record.

Normalization maps GitHub issue/PR fields to `issueNumber/title/url/createdAt/summary`; issue and review comments to a unified typed `discussion[]`; and commit/diff responses to `sha/message/author/committedAt/url/codeChanges[]`. Review-local metadata (path, commit IDs, diff hunk, line, side) is retained.

Prompt cleaning strips Markdown/HTML, excludes likely bots, truncates discussion with a head/tail strategy, caps review diff hunks, and allocates a significance-prioritized patch budget. RAG normalization uses line-ending and blank-line normalization before overlapping chunks. Missing patches become empty strings and therefore remain visible as missing evidence.

The complete attribute treatment table is `data-cleaning-rules.csv`. Potential information loss is explicitly recorded there.
