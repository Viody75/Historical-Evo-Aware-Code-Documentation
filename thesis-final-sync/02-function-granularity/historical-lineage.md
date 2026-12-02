# Historical Function Lineage

`buildFunctionLineages` groups only mapped changes sharing `functionId`, sorts them chronologically, deduplicates versions by `versionId`, and records observed PR numbers. Rename and relocation inference are deliberately excluded.

Primary observed lineage:

- Function: `build`
- File: `packages/next/src/build/index.ts`
- ID: `fn_0v5580s`
- PRs: #101540 → #100612 → #101978
- Change instances: 8
- Version objects: 16
- Commit order: cbc19549 → 064ee683 → 0812bab3 → ab296f8b → fa157cd6 → 062fc1de → 4c212148 → 148ad9a8

This is an evidence-bounded lineage across the selected PRs, not proof that every intervening repository revision was observed.
