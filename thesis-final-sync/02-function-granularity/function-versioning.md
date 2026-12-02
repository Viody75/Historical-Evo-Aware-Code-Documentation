# Function Versioning

Three identifiers are distinct:

- `functionId`: logical identity based on normalized repository, same file path, and detected function name.
- `versionId`: deterministic hash of `functionId:commitSha:before|after`.
- `changeId`: deterministic hash of repository, PR, commit, file, hunk, and identity/status basis.

A version stores side, commit, file, signature, start/end, range source, snippet, and detection method. A change links the before and after version IDs plus PR, commit, hunk, and evidence references. `parentCommitSha` is currently `null` because the acquisition payload does not preserve parent SHA; chronological order uses `committedAt` and SHA as tie-breakers.

The model prevents two changes with the same category from collapsing. UI grouping is presentation-only; individual `changeId` records remain underneath.
