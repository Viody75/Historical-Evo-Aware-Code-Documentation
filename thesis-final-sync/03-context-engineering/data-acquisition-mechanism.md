# Data Acquisition Mechanism

This document describes the implemented mechanism; the final export did **not** run it.

`GitHubIngestionService` accepts `issue`, `backfill`, or `forward` mode. It normalizes `owner/repo`, selects merged PR candidates, and requests issue details, issue comments, review comments, PR commits, PR metadata, and each commit diff through GitHub REST endpoints. Only merged PRs with at least one commit become `HistoricalIssueEntry` records. Batch size is clamped to 1–20 and automatic scans stop after 10 pages.

The normalized payload is merged by issue number, written to the ingestion workspace, and copied into a versioned snapshot. A shallow clone of the configured branch is stored beside `history.json`. Optional stages index PostgreSQL, generate summaries when an API key is configured, and persist relational records.

Limitations: comments/reviews/commits request `per_page=100` without full pagination; commit file patches may be absent or truncated by GitHub; the clone is branch-head depth-one rather than a complete Git history.
