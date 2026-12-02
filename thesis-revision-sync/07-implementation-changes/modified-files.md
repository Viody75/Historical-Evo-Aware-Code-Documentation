# Berkas Implementasi yang Diubah

| Berkas | Perubahan |
|---|---|
| `app/history-viewer/types.ts` | kontrak function identity/version/change, metadata seed, dan evidence rationale |
| `app/history-viewer/lib/functionGranularity.ts` | parser diff, detection, identity, snippets, status/confidence |
| `app/history-viewer/lib/issueAnalysis.ts` | seed per hunk/function/category |
| `app/history-viewer/lib/evidenceValidation.ts` | allow-list dan fallback evidence |
| `app/history-viewer/server/SnapshotSummaryService.ts` | context pack, strict response schema rationale evidence, allow-list merge, summary field, schema fingerprint |
| `app/history-viewer/lib/GitHubHistoryApi.ts` | meneruskan opsi `forceRegenerate` ke summary route |
| `app/history-viewer/components/FunctionEvolutionExplorer.tsx` | tab mapped/unresolved, search, unresolved boundary, kronologi commit, snippet before–after, dan rationale tervalidasi |
| `app/history-viewer/components/HistorySnapshotViewer.tsx` | memasang explorer dan meminta regenerasi eksplisit saat summary tersimpan |
| `tests/function-granularity.test.ts` | delapan skenario functional verification |
| `scripts/export-thesis-function-evidence.mjs` | ekspor kasus nyata tanpa menimpa snapshot |
| `package.json` | script test function granularity |
| `tsconfig.json` | mengizinkan `.ts` import pada no-emit tests |
| `eslint.config.mjs` | mengecualikan dependency vendor pada `.venv-evaluation` dari lint JS aplikasi |

Direktori `thesis-revision-sync/` berisi bukti dan dokumentasi turunan. `docs/4-plus-1-architecture-view-model.md` sudah ada sebagai dokumen kerja terpisah dan tidak ditimpa oleh sinkronisasi ini.
