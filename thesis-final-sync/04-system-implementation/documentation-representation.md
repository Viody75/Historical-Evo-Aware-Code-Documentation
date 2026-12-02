# Documentation Representation

The final interface combines four complementary layers:

- **Visual layer:** metric cards, mapped/unresolved tabs, searchable function groups, commit arrows, colored before/after code, PR journey, file tree, and diff panes.
- **Knowledge layer:** background, discussion narrative, rationale, cause–effect–solution, change contrast, impact, testing, and evidence source/scope.
- **History layer:** ordered PRs and commits, stored patches, function versions, lineage, and temporal retrieval trace.
- **Evidence layer:** clickable PR/commit/discussion/patch identifiers and explicit unresolved boundaries.

Function Change Explorer groups mapped cards by deterministic `functionId` and unresolved cards by exact file path while preserving raw instances. Selecting a function chronology commit automatically remounts Evolution Timeline on the same PR/commit and focuses the affected file under Code Snippet.
