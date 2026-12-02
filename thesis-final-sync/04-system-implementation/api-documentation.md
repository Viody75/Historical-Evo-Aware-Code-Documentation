# API Documentation

| Endpoint | Method | Purpose / behavior |
|---|---|---|
| `/api/github` | GET | GitHub proxy; endpoint query is forwarded with optional token |
| `/api/history-snapshots` | GET/POST | List/create snapshots |
| `/api/history-snapshots/:id/summary` | GET/POST | Read or generate structured summaries |
| `/api/history-snapshots/:id/evaluation` | GET/POST | Read draft/state or run evaluator |
| `/api/history-snapshots/:id/repo` | GET | List snapshot repo files |
| `/api/history-snapshots/:id/repo/file` | GET | Read one guarded snapshot file path |
| `/api/ingestion/trigger` | POST | Authorized manual/scheduled ingestion |
| `/api/webhook` | GET/POST | Health and merged-PR ingestion trigger |
| `/api/rag/index` | POST | Re-index one stored snapshot |
| `/api/database` | GET/POST | Database state/persistence support |
| `/api/database/significance-flags` | GET | Query stored significance flags |
| `/api/extension/history-trail` | GET/OPTIONS | CORS-enabled external history trail |

`INGESTION_TRIGGER_SECRET` optionally protects mutation/query endpoints through Bearer or `x-ingestion-secret`. The webhook is synchronous and does not verify `X-Hub-Signature-256`; this is a production limitation.
