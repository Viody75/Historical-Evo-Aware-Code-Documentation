# Supported Change Types

| Scenario | Support | Mechanism / limitation |
|---|---|---|
| Body modification | Supported when callable appears in hunk header/context | Same path/name mapping; hunk-estimated range |
| Signature modification | Supported for one recognizable name | Changed before/after signature produces versions |
| Parameter modification | Heuristic classification | Paired added/deleted signatures; count/order/name/type rules |
| Function addition/deletion | Supported when added/deleted signature is visible | One side version may be null |
| Rename | Ambiguous / unresolved | Different names in one hunk are not guessed |
| Relocation | Unsupported lineage | Function ID includes path; move creates another ID |
| Split/merge | Unsupported | Requires semantic/code-graph reasoning |
| Anonymous function | Generally unresolved | No stable name for identity |
| Nested function | Partial | Can map if its signature is visible; lexical ownership is not modelled |
| Overloaded method | Partial/ambiguous | Identity uses path+name, not full overload signature |
| Non-function/config/docs | Represented as outside_function or unresolved | Preserved in data; hidden/grouped separately in function UI |

The conservative behavior is a research safeguard: unsupported cases remain explicit rather than creating false lineage.
