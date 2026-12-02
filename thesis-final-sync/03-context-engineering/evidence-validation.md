# Evidence Validation and Sanitization

Validation layers are intentionally distinct:

1. strict response schema validates fields/types and batch count/order;
2. discussion narratives retain only real non-bot discussion refs and derive participants from source records;
3. original rationale refs are allow-listed from the current issue, discussion, commits, patches, and non-future retrieved evidence;
4. invalid refs are removed; empty sets fall back to a related commit or PR and mark the source `inferred`;
5. retrospective outcomes retain only refs from future documents;
6. change contrast preserves deterministic implementation evidence separately from rationale evidence and scope.

Existence and allow-list validity do not establish semantic support. The system exposes refs for researcher/developer inspection; claim-level semantic verification remains a human evaluation task.
