# PostgreSQL Context Retrieval

`RagDocumentBuilder` indexes PR bodies, discussions, commits, patches, and generated summaries. Text is normalized and split at paragraph/line boundaries into 4,000-character chunks with 400-character overlap. Each document preserves issue, commit, filename, metadata, and evidence refs.

PostgreSQL stores a generated weighted `tsvector` (title=A, content=B) with a GIN index. The main query uses `websearch_to_tsquery('simple', query)`, `ts_rank_cd(..., 32)`, and a +0.5 exact-filename boost. It excludes the current issue, orders by score/kind/id, and clamps limits to 1–24. If full text returns no rows, up to eight ≥3-character tokens drive a substring fallback scored 0.6 for filename, 0.2 title, or 0.1 content.

The query builder selects up to 18 unique terms from filenames, PR title/body, and commit subjects. Retrieval requests 24 rows, then temporal selection retains at most eight documents, including up to four past and four future documents. Future evidence is prohibited from explaining original motivation and is accepted only for retrospective outcomes.

An actual query, scores, directions, and selected documents are in `examples/retrieved-context.json`. Generated summaries are retrieval context but never accepted as independent original evidence for their own claims.
