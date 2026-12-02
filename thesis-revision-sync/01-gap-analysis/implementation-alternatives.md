# Function Granularity Alternatives

| Alternative | Granularity | Traceability | Language support | Complexity | Cost | Fit with current architecture |
| --- | --- | --- | --- | --- | --- | --- |
| File-level patch only | Low | File only | Broad | Low | Low | Existing baseline; insufficient |
| Diff hunk + signature heuristics | Medium | Commit/file/hunk/function candidate | Selected common syntax | Medium | Low | Best incremental first step |
| Full-source regex scanner | Medium | Function ranges in checked-out source | Selected languages | Medium | Medium | Needs reliable before revision checkout |
| Language-specific parser | High for one language | Accurate symbols/ranges | One/few languages | High | Medium | Suitable future improvement |
| Tree-sitter multi-language AST | High | Strong syntax identity | Broad with grammars | High | Medium/high | Adds dependency and architecture weight |
| Code graph / semantic lineage | Very high | Rename/move/call graph | Language-dependent | Very high | High | Not justified for minimum revision |

## Decision

Implement a hybrid **diff-hunk + callable-signature heuristic**. It preserves
individual hunks, identifies supported callable declarations, records
confidence, and explicitly labels unresolved or non-function changes. Stable
lineage is limited to matching repository, file path, and qualified function
name. Rename, move, split, merge, overload, anonymous, and nested-function
ambiguities are not silently resolved.

This decision avoids claiming a formal AST while directly correcting the seed
aggregation defect.

