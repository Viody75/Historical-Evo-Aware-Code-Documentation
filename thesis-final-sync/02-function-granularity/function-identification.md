# Function Identification

Implementation: `app/history-viewer/lib/functionGranularity.ts`.

1. `parseUnifiedDiffHunks` parses `@@ -a,b +c,d @@` ranges and tracks before/after line numbers.
2. `findCallableCandidate` searches changed signatures, hunk-header context, then context/added/deleted lines.
3. Supported patterns cover named JS/TS functions, arrow assignments, Python `def`, Rust `fn`, Go `func`, and common method forms.
4. More than one changed callable name in one hunk becomes `unresolved`; the detector does not guess a rename.
5. Non-source extensions and module-only import/export changes become `outside_function`.
6. A mapped identity uses `fn_<FNV-like stable hash(repository:file:name)>`.

Ranges are exact only for the detected signature line; the end line is the maximum hunk extent and is labelled `hunk_estimate` where appropriate. Snippets are patch-side reconstructions capped at 2,000 characters, not full parser-derived function bodies.

Final dataset result: 134 instances (unresolved=85, mapped=46, outside_function=3). Ambiguity is retained as data instead of being silently connected.
