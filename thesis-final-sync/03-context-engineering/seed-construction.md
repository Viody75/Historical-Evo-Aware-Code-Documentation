# Deterministic Seed Construction

A seed is the stable bridge between patch analysis and narrative generation. Input is a changed patch line plus the matching function change for the same commit, file, and hunk.

Deterministic/extracted fields: `changeId`, function/version IDs, function name/signature/kind, mapping status, confidence, detection method, affected file/hunk, before/after snippets, change type, significance, group, reason, commit IDs, evidence refs/source, and scope. The LLM only completes `before`, `after`, rationale, and rationale evidence fields.

Seeds with identical labels never lose local identity because the key includes commit/file/hunk and the resulting `changeId` embeds the underlying function change ID when available. UI grouping by function/file is a view concern; raw seeds and changes remain individual records.

Actual seed: `examples/generated-seed.json`.
