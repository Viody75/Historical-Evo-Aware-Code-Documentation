# Developer Evaluation Task Support

Use one task per selected PR, with the same target function `build` and its mapped changes. Do not reveal the reference answer before completion.

## Task 1 — PR #101978

- Target: `build` in `packages/next/src/build/index.ts`.
- Revision(s): `ab296f8b`, `fa157cd6`, `062fc1de`, `4c212148`, `148ad9a8`.
- Evidence supplied: patch-side before/after, PR description, relevant discussion/commit refs, generated narrative.
- Questions: What behavior changed? What problem or constraint motivated it? Which evidence supports that explanation? How confident are you that the rationale applies to this function?
- Reference location: `pr-01/` and `reference-answers.md`.
- Stored narrative orientation: next build now fails early (before compiling) with a clear error when NODE_ENV=development is set and the build isn't opted into development builds. Previously builds could compile then fail during prerendering with confusing runtime errors…

## Task 2 — PR #101540

- Target: `build` in `packages/next/src/build/index.ts`.
- Revision(s): `cbc19549`.
- Evidence supplied: patch-side before/after, PR description, relevant discussion/commit refs, generated narrative.
- Questions: What behavior changed? What problem or constraint motivated it? Which evidence supports that explanation? How confident are you that the rationale applies to this function?
- Reference location: `pr-02/` and `reference-answers.md`.
- Stored narrative orientation: Move Turbopack route bundle stats generation from a JS step into Rust/Turbotasks. The new implementation computes .next/diagnostics/route-bundle-stats.json as a normal emitted build asset, reading first-load chunks from each endpoint's comp…

## Task 3 — PR #100612

- Target: `build` in `packages/next/src/build/index.ts`.
- Revision(s): `064ee683`, `0812bab3`.
- Evidence supplied: patch-side before/after, PR description, relevant discussion/commit refs, generated narrative.
- Questions: What behavior changed? What problem or constraint motivated it? Which evidence supports that explanation? How confident are you that the rationale applies to this function?
- Reference location: `pr-03/` and `reference-answers.md`.
- Stored narrative orientation: tsconfig included both .next/types and .next/dev/types. When a previous next dev stopped, .next/dev/types could become stale and cause tsc/next build type checks to fail (missing modules / layout constraints). Previously the workaround was …

Collect accuracy/completeness ratings, time, evidence used, and participant explanation separately. No participant result is included in this bundle.
