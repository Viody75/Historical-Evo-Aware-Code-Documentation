# Historical Autodocs — Final Thesis Synchronization

This directory is the technical evidence bundle for the final research state of **Historical Autodocs**. It is generated exclusively from the local snapshot `vercel-next-js-2026-12-01T17-09-21-464Z`, the current source tree, and stored evaluation artifacts. The exporter does not call GitHub or an LLM.

## Final dataset

- Repository: `vercel/next.js`
- Selected merged PRs: #101978, #101540, #100612
- Primary longitudinal function: `build` in `packages/next/src/build/index.ts`
- Function ID: `fn_0v5580s`
- Observed changes: 8 across three PRs; this is not a claim that every intermediate repository revision is present.

## Reproduce the export

```bash
node --experimental-strip-types scripts/export-thesis-final-sync.mjs
```

Start with [THESIS_IMPLEMENTATION_SYNC.md](THESIS_IMPLEMENTATION_SYNC.md). Open [RESEARCHER_ACTION_REQUIRED.md](RESEARCHER_ACTION_REQUIRED.md) for empirical or presentation work that cannot be completed from source code alone.
