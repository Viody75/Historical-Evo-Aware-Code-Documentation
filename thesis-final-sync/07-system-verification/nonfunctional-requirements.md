# Nonfunctional Requirements

| ID | Quality | Requirement / current measure |
|---|---|---|
| NFR-01 | Traceability | Every function change contains original commit/file/hunk refs; narratives expose refs and scope |
| NFR-02 | Determinism | IDs, metrics, size, seeds, and lineage are local functions of fixed stored input |
| NFR-03 | Reproducibility | Snapshot ID, source version, dependencies, commands, schemas, and stored evaluation are exported |
| NFR-04 | Data integrity | Original normalized history remains separate from prompt excerpts and generated prose |
| NFR-05 | Failure transparency | Unresolved mapping, inference, missing tools, and partial failure are visible |
| NFR-06 | Security | Secrets are environment-only and excluded from artifacts; mutation endpoints can use a shared secret |
| NFR-07 | Usability | One grouped function card preserves chronology; changed lines use distinct deletion/addition colors |
| NFR-08 | Maintainability | UI, route, orchestration, analysis, store, and evaluation responsibilities are separated |
| NFR-09 | Portability | Stored snapshot reading needs only the app; regeneration adds PostgreSQL/OpenAI dependencies |
| NFR-10 | Performance boundary | Prompt/retrieval size caps prevent unbounded context; no benchmark claim is made |

Production limits are explicit: webhook signature verification is absent; webhook work is synchronous; filesystem snapshots require shared durable storage for multiple instances; function parsing is regex/diff based rather than a complete language parser.
