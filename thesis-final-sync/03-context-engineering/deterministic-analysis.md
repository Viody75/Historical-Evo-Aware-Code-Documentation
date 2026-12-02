# Deterministic Analysis

`calculateIssueMetrics` calculates:

- `discussionCount = discussion.length`;
- `commitCount = commits.length`;
- `fileChangedCount = |unique filename|`;
- `codeChangeCount = Σ commit.codeChanges.length`;
- additions = patch lines beginning `+`, excluding `+++`;
- deletions = patch lines beginning `-`, excluding `---`;
- hunk count = patch lines beginning `@@`.

Function change count is calculated separately by parsing every hunk. Change-type rules inspect comments, statements, indentation, control/loop/else constructs, declarations, parameters, and return types. The process is deterministic and reproducible but heuristic: regex matches and paired lines do not provide formal semantic equivalence.

Actual calculations are exported in `examples/calculated-metrics.json`. These custom rules are engineering operationalizations, not presented as established academic formulas.
