# CI/CD and Continuous Documentation Integration

## Implemented integration

`POST /api/webhook` accepts a GitHub `pull_request` event, ignores non-closed or unmerged PRs, and synchronously calls `GitHubIngestionService.run`. `POST /api/ingestion/trigger` provides an explicit authorized trigger. The service normalizes and merges history, creates a snapshot, optionally persists PostgreSQL data, and optionally invokes summary generation. Snapshot success is retained if optional database or summary work fails, while warnings/errors are recorded.

The webhook returns HTTP 202 only after its awaited processing finishes; it is therefore logically synchronous despite the accepted status. A shared secret can be checked, but GitHub HMAC signature verification and delivery replay protection are not implemented.

## Dependencies and storage

New acquisition requires GitHub access; summary regeneration requires OpenAI and may use PostgreSQL retrieval. Existing snapshot viewing requires neither. Filesystem snapshots are the documentation store; PostgreSQL is a relational/search projection. Multi-instance deployment needs shared durable storage and coordinated ingestion.

## Installed workflow and test profile

The actual source-controlled workflow is `.github/workflows/historical-autodocs.yml`. For a merged PR it runs function tests and the production build, then calls the deployed ingestion trigger in a separate, non-critical job using `HISTORICAL_AUTODOCS_TRIGGER_URL` and `HISTORICAL_AUTODOCS_TRIGGER_SECRET`. Manual dispatch runs an isolated normal/slow/failed scenario suite. The ready test profile is `config/cicd-test-repository.yml`; secret values are never stored.

The local suite in `cicd-evidence/` is actual execution evidence for orchestration and critical-path isolation. It uses a frozen merged-PR fixture and an isolated documentation worker, so it does not claim a GitHub-hosted runner, external webhook delivery, GitHub reacquisition, database/LLM delay, or production deployment.

`cicd-workflow.yml` remains a compact reference excerpt for thesis presentation.
