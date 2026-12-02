# Change Type and Significance Classification

`inferChangeContrastSeeds` applies the ordered local rules in `issueAnalysis.ts`. The fixed mapping lives in `changeSignificanceRules.ts`:

| Significance | Categories |
|---|---|
| Crucial | class/interface contract, parameter count/order/type, return type |
| Medium | loop/control condition, else branch, statement parent/scope, parameter rename |
| Low | statement insert/delete/order/update |
| None | comment insert/delete/update |

The seed key `commit:file:hunk:changeKind` prevents duplicate same-kind labels inside one hunk but keeps the same category separate across functions/hunks. Rule precedence follows the implementation sequence; multiple categories may be emitted for one hunk. Significance is deterministic and cannot be overwritten by the LLM.

All 20 rule definitions, reason strings, and groups are present in `app/history-viewer/lib/changeSignificanceRules.ts`.
