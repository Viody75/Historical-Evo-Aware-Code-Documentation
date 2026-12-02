# Historical Artifact Relationships

`HistoricalIssueEntry` normalizes each PR into PR metadata, `discussion[]`, and `commits[]`. Each commit contains `codeChanges[]`; every code change holds a filename and unified patch. The deterministic detector parses patch hunks, associates a callable when possible, and emits function change/version objects. Seeds retain those IDs. Generated narratives cite typed evidence references and are sanitized against an allow-list.

The relationship is therefore:

`PR → discussion/commit → patch → hunk → function change → function version → lineage`

Rationale is linked by evidence reference and explicit scope. `issue:<n>` is PR scope; `commit:<sha>` is commit scope; `patch:<sha>:<file>` is file/patch scope; a seed can retain `functionId` and hunk identity. A reference can be structurally valid while still requiring human semantic verification.

See `08-diagrams/source/06-artifact-relationships.mmd`.
