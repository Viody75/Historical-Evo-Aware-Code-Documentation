# Changelog — Thesis Revision

## Added

- patch/hunk parser and heuristic callable detection;
- logical function, function version, and change instance contracts;
- explicit before/after version objects and chronological cross-PR lineage index;
- explicit mapped/outside-function/unresolved states and confidence;
- per-instance seed identity and function metadata in LLM context;
- reusable evidence allow-list sanitizer;
- eight deterministic functional tests;
- interactive Function Evolution Explorer on the snapshot detail page;
- mapped/unresolved tabs, search, unresolved boundary explanation, and
  commit-selectable before/after code history;
- rationale evidence source, evidence refs, and evidence scope on each
  change-contrast narrative;
- real-case evidence export script and thesis synchronization artifacts.
- post-revision LLM run manifest with validated summary and persistence counts.

## Changed

- seed map no longer uses change category as its sole key;
- summary schema fingerprint version increased from 2 to 4;
- generated/reused PR summary now includes `functionChangeInstances`;
- snapshot summary index now persists `functionLineages`;
- merged change contrast preserves deterministic function metadata.
- explicit re-generation from the UI now sends `forceRegenerate` when a saved
  summary exists;
- the separate function-lineage timeline and visible outside-function list were
  removed from the explorer; lineage remains an internal chronology source.

## Preserved

- existing classification labels/significance rules;
- PR-level `GeneratedIssueSummary` as final presentation unit;
- existing evidence reference forms and snapshot readability;
- existing database schema; no destructive migration.
