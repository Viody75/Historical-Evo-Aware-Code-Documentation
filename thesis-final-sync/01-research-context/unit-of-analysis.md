# Unit of Analysis

The **primary unit of analysis is a function change instance**, represented by `FunctionChangeInstance` in `app/history-viewer/types.ts` and produced by `identifyFunctionChanges`.

| Unit | Role | Identity | Relationship |
|---|---|---|---|
| Pull Request | Historical context and grouping | `issueNumber` | Contains discussions and commits; it is not treated as a function identity |
| Function change | Primary analytical unit | `changeId` | Connects one commit/file/hunk to a logical function when mapping succeeds |
| Commit | Revision unit | full SHA | Orders observed changes and contains file patches |
| Patch/hunk | Implementation evidence | `patch:<sha>:<file>[:hunk:n]` | Supplies changed lines, ranges, snippets, and local evidence |
| Discussion/commit message | Potential rationale evidence | typed evidence ref | May explain intent; scope is preserved and not broadcast to every function |
| Logical function | Cross-revision grouping | `functionId` | Stable only for the same normalized repository, file path, and detected name |
| Function version | Before/after state | `versionId` | Scoped to function ID, commit, and side |

PR-level text remains context. It becomes function-level evidence only when local routing and semantic generation support that scope.
