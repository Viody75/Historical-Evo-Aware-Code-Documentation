# Historical Knowledge Analysis

| Knowledge question | Latest source only | Earlier source/patch required | Discussion or commit evidence required | Historical Autodocs contribution |
|---|---|---|---|---|
| What does `build` currently contain? | Yes, for current structure | No | No | Focused current/after snippet and file context |
| Which lines changed in each selected revision? | No | Yes | No | Commit chronology, before/after snippets, patch refs |
| Was a function modified more than once? | No | Yes | No | Stable function ID and distinct change/version IDs |
| What condition motivated the change? | Usually no | Patch may suggest it | Yes for explicit intent | Evidence-scoped rationale with explicit/inferred marker |
| What alternatives or constraints appeared in review? | No | Rarely | Yes | Discussion narrative and original refs |
| How do three PRs relate to one logical function? | No | Yes | Sometimes | Observed cross-PR lineage |

The implementation reconstructs **navigable historical context**, not authoritative developer intent. Patch evidence is strong for what changed; discussion and commit messages are candidates for why; LLM prose is a synthesis and is never promoted to original evidence. Valid reference IDs establish provenance but semantic support still requires claim-level review.

The selected `build` lineage is especially useful because it demonstrates that PR is the context container while function change is the analysis unit. It also shows the limitation of name-and-path lineage: renames, moves, splits, and merges are not inferred.
