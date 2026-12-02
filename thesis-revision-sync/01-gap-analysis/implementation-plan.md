# Incremental Implementation Plan

## P0 — Required for revision

1. Add function/hunk domain contracts without removing existing fields.
2. Parse unified diff hunks and detect supported callable signatures.
3. Produce stable per-instance IDs and explicit mapping status/confidence.
4. Change seed generation from category aggregation to instance preservation.
5. Pass function metadata into the LLM context and merge it back unchanged.
6. Add deterministic fixture tests for the eight required scenarios.

## P1 — Evidence and reporting

1. Re-run local deterministic analysis on an existing public snapshot.
2. Export actual function instances, seeds, metrics, and case metadata.
3. Create preliminary claim-level evidence audit for researcher review.
4. Generate diagrams and implementation-change documentation.

## P2 — Explicitly deferred

- parser-backed AST identity;
- rename/move/split/merge inference;
- semantic evidence entailment classifier;
- database-normalized function tables;
- regeneration of prior empirical scores.

No database migration is planned for P0. New metadata is optional in TypeScript
contracts and remains available in JSON/raw columns, preserving existing
summary and visualization consumers.
