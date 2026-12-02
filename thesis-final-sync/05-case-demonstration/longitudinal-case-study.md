# Longitudinal Case Study: `build`

## Case boundary

The demonstration follows logical function `build` (`fn_0v5580s`) in `packages/next/src/build/index.ts` through the three selected merged PRs. The dataset contains 8 mapped changes and 16 patch-side versions for this function. The chronology represents only revisions observed in the selected PRs, not every revision in the upstream repository.

| PR | Problem/change context | Commits in PR | Human discussions | Observed `build` changes |
|---|---|---:|---:|---:|
| [#101978](https://github.com/vercel/next.js/pull/101978) Fail next build early when NODE_ENV=development | Stored PR description, commit history, patch and discussion evidence | 5 | 3 | 5 |
| [#101540](https://github.com/vercel/next.js/pull/101540) Compute Turbopack route bundle stats in Rust | Stored PR description, commit history, patch and discussion evidence | 3 | 13 | 1 |
| [#100612](https://github.com/vercel/next.js/pull/100612) Remove stale .next/dev/types in next typegen and next build | Stored PR description, commit history, patch and discussion evidence | 6 | 6 | 2 |

## Observed chronology

1. `cbc19549` — PR #101540, `packages/next/src/build/index.ts`, lines 4852–4865, evidence `patch:cbc19549823e96fbc644336220219864316c31e9:packages/next/src/build/index.ts`, `patch:cbc19549823e96fbc644336220219864316c31e9:packages/next/src/build/index.ts:hunk:1`.
2. `064ee683` — PR #100612, `packages/next/src/build/index.ts`, lines 1701–1716, evidence `patch:064ee6835617c78920a241b9c52d93da715272e8:packages/next/src/build/index.ts`, `patch:064ee6835617c78920a241b9c52d93da715272e8:packages/next/src/build/index.ts:hunk:1`.
3. `0812bab3` — PR #100612, `packages/next/src/build/index.ts`, lines 1709–1715, evidence `patch:0812bab3efebb543d7f898ec19e4f84856ebe7c6:packages/next/src/build/index.ts`, `patch:0812bab3efebb543d7f898ec19e4f84856ebe7c6:packages/next/src/build/index.ts:hunk:0`.
4. `ab296f8b` — PR #101978, `packages/next/src/build/index.ts`, lines 1218–1241, evidence `patch:ab296f8b66a993a32e86e3b0272eacf9fcb02bc9:packages/next/src/build/index.ts`, `patch:ab296f8b66a993a32e86e3b0272eacf9fcb02bc9:packages/next/src/build/index.ts:hunk:0`.
5. `fa157cd6` — PR #101978, `packages/next/src/build/index.ts`, lines 1220–1239, evidence `patch:fa157cd61fb930255035a0becf34669a78142aed:packages/next/src/build/index.ts`, `patch:fa157cd61fb930255035a0becf34669a78142aed:packages/next/src/build/index.ts:hunk:0`.
6. `062fc1de` — PR #101978, `packages/next/src/build/index.ts`, lines 1220–1246, evidence `patch:062fc1dea1bda16790fb3c3c5dd344f072ed8fcb:packages/next/src/build/index.ts`, `patch:062fc1dea1bda16790fb3c3c5dd344f072ed8fcb:packages/next/src/build/index.ts:hunk:0`.
7. `4c212148` — PR #101978, `packages/next/src/build/index.ts`, lines 1220–1236, evidence `patch:4c2121488153dae33806167fc2c618f20320f45e:packages/next/src/build/index.ts`, `patch:4c2121488153dae33806167fc2c618f20320f45e:packages/next/src/build/index.ts:hunk:0`.
8. `148ad9a8` — PR #101978, `packages/next/src/build/index.ts`, lines 1234–1240, evidence `patch:148ad9a82e4bf0ba069276ea8cefcf6c356f0b6b:packages/next/src/build/index.ts`, `patch:148ad9a82e4bf0ba069276ea8cefcf6c356f0b6b:packages/next/src/build/index.ts:hunk:0`.

Each change retains a distinct `changeId`, before/after `versionId`, commit SHA, hunk, patch snippets, and evidence scope. The interface groups these changes under one `build` card for comprehension while the underlying instances remain separate. Selecting a commit in this chronology selects the same PR and commit in Evolution Timeline and focuses the affected file.

## Method execution

For every PR, the corresponding `pr-0x/` directory contains stored historical evidence, deterministic seeds, mapped function changes, patch-side before/after excerpts, retrieved context, validated narrative, and the final processed object. PR-level narrative is not automatically treated as function-level evidence. The claim table records the narrower scope when available and labels semantic validation as a researcher task.

## Interpretation

The latest source can reveal current behavior and structure, but not why earlier alternatives changed, which constraints appeared during review, or how behavior evolved through selected commits. Historical Autodocs connects those questions to versions and evidence without claiming causal certainty beyond the retained scope.
