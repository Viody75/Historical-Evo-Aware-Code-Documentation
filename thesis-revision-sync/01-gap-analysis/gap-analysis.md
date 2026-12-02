# Gap Analysis Against Thesis Revision

| ID | Requirement | Baseline | Gap | Proposed minimum improvement | Complexity | Acceptance criterion | Verification |
| --- | --- | --- | --- | --- | --- | --- | --- |
| FR-01 | Identify affected functions | Patch file only | No callable identity | Patch-hunk signature detector with confidence | Medium | Supported signatures receive stable function metadata | Fixture tests |
| FR-02 | Function identity across revisions | None | Cannot connect same function | Stable repository/file/name identity; explicit ambiguity | Medium | Same supported name/path maps to same identity | Multi-PR fixture |
| FR-03 | Function-level patch mapping | File-level patch ref | No hunk/range mapping | Preserve hunk index and old/new ranges | Medium | Each instance records affected hunk | Fixture tests |
| FR-04 | Function-level rationale | PR/category-level | Rationale can be over-applied | Add function metadata to seeds/context; retain unresolved scope | High | LLM receives instance scope and evidence | Prompt artifact inspection |
| FR-05 | Function-level evidence | Commit/file refs | No scope distinction | Add evidenceScope and affectedHunks | Medium | Output distinguishes PR/commit/file/hunk/function | JSON inspection |
| FR-06 | Cross-PR lineage | None | No chronological versions | Build deterministic lineage for same path/name only | High | Supported versions sort by commit time/PR order | Multi-PR fixture |
| FR-07 | Seed aggregation | Map by category | Unrelated evidence merged | Seed per hunk/function/category instance | Medium | Same category in two functions produces two seeds | Test 03 |
| FR-08 | Before/after representation | LLM narrative only | No deterministic snippets/version IDs | Capture deleted/added hunk snippets and side version IDs | Medium | Instance contains before/after patch snippets | Test 01 |
| FR-09 | Evidence relevance | Existence allow-list | Valid ref may not support claim | Add scope metadata and claim audit; do not claim semantic proof | High | Unsupported association remains inferred/unresolved | Test 05 + researcher review |
| FR-10 | Real-world demonstration | Stored snapshots exist | No revision-specific function artifact | Reprocess one actual stored case with new local analyzer | Medium | Actual snapshot produces function instances and case report | Artifact comparison |
| FR-11 | Reproducibility | Manual commands | No baseline manifest/test log | Version manifest, scripts, logs, artifact index | Low | Commands and versions recorded | File inspection |
| FR-12 | Functional verification | No suite | Claims unverified | Add deterministic fixture runner and execute eight scenarios | Medium | Actual log and PASS/FAIL/BLOCKED results exist | Test execution |

## Core Gap

Baseline seed identity is the category name. The following conceptual operation
is present:

```text
Map<changeCategory, seed>
```

Consequently, repeated categories append commit IDs and patch refs to the same
seed. The required identity is instead:

```text
change instance = commit + file + hunk + detected function scope + category
```

Category-level grouping may still be used by visualization, but only after
individual instances and their evidence remain available.

