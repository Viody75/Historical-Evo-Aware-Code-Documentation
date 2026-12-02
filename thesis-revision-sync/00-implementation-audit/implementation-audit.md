# Initial Implementation Audit

## Baseline

Audit ini merekam implementasi **sebelum perubahan function-level** dilakukan.
Baseline berada pada branch `master`, commit
`b2bcec66fc5ed1496c2d564f7fd3bc04d506aa83`. Working tree telah memiliki satu
file dokumentasi tidak terlacak, yaitu
`docs/4-plus-1-architecture-view-model.md`; file tersebut dipertahankan.

## Ringkasan Temuan

Sistem telah mengimplementasikan alur PR-centric secara end-to-end: mengambil
metadata GitHub, menormalisasi PR/diskusi/commit/patch, membuat snapshot,
menghitung metrik dan klasifikasi heuristik, melakukan PostgreSQL full-text
retrieval, menghasilkan summary terstruktur melalui OpenAI, menyanitasi
evidence reference, dan menampilkan timeline evolusi.

Kesenjangan utama adalah tidak adanya identitas fungsi, versi fungsi, instance
perubahan fungsi, dan lineage lintas revisi. `inferChangeContrastSeeds()`
menggunakan `Map<SummaryChangeKind, SummaryChangeContrastSeed>`, sehingga
perubahan berkategori sama pada banyak file atau fungsi digabung menjadi satu
seed. Stored summary lama membuktikan agregasi tersebut dapat menghasilkan satu
seed dengan puluhan hingga ratusan patch reference.

## Audit Komponen

| Komponen | Status awal | Implementasi aktual | Input → output | Keterbatasan utama |
| --- | --- | --- | --- | --- |
| Arsitektur Next.js BFF | IMPLEMENTED_AND_VERIFIED | UI dan route handler berada pada project yang sama | HTTP/UI → page atau JSON | Beberapa endpoint belum memiliki auth aplikasi |
| Akuisisi GitHub | IMPLEMENTED_NOT_VERIFIED | `GitHubHistoryApi`, `GitHubServerClient` | Repo/PR → issue, komentar, review, commit, patch | Pagination tidak lengkap pada semua jalur |
| Normalisasi histori | IMPLEMENTED_AND_VERIFIED | `buildHistoricalIssue()` dan export UI | Payload GitHub → `HistoricalIssueEntry` | Unit utama masih PR |
| Cleaning/trimming | IMPLEMENTED_AND_VERIFIED | `stripMarkdown`, `truncateDiscussion`, patch budget | Raw body/patch → prompt excerpts | Cleaning prompt berbeda dari raw snapshot |
| Snapshot | IMPLEMENTED_AND_VERIFIED | `SnapshotWorkspaceStore` | Payload + branch → history, metadata, shallow clone | Filesystem lokal dan shallow clone |
| Metrik deterministik | IMPLEMENTED_AND_VERIFIED | `calculateIssueMetrics()` | Patch/issue → counts | Nilai bergantung kelengkapan patch |
| Change size | IMPLEMENTED_AND_VERIFIED | `classifyChangeSize()` | Metrics → small/medium/large | Threshold heuristik lokal |
| Change kind/significance | PARTIALLY_IMPLEMENTED | Regex dan rules pada `issueAnalysis.ts` | Baris diff → category/significance | Bukan AST; language-sensitive |
| Seed deterministik | PARTIALLY_IMPLEMENTED | `inferChangeContrastSeeds()` | Patch groups → category seed | Menggabungkan instance berdasarkan category |
| Function identification | NOT_IMPLEMENTED_AT_BASELINE | Tidak ditemukan | — | Tidak ada symbol/function identity |
| Function version identity | NOT_IMPLEMENTED_AT_BASELINE | Tidak ditemukan | — | Tidak ada before/after version object |
| Function patch mapping | NOT_IMPLEMENTED_AT_BASELINE | Evidence hanya commit/file patch | — | Tidak ada range atau hunk identity |
| Cross-PR function lineage | NOT_IMPLEMENTED_AT_BASELINE | Tidak ditemukan | — | History tree bukan code graph |
| PostgreSQL persistence | IMPLEMENTED_NOT_VERIFIED | `PostgresHistoryStore` | Histori/summary → relational tables | Opsional; schema dibuat saat runtime |
| PostgreSQL RAG | IMPLEMENTED_AND_VERIFIED | FTS + substring fallback | Query → ranked `rag_documents` | Lexical, bukan semantic/vector |
| Temporal context | IMPLEMENTED_AND_VERIFIED | `past/current/future/unknown` labeling | Retrieved docs → temporal pack | Timestamp menggunakan metadata yang tersedia |
| LLM structured generation | IMPLEMENTED_AND_VERIFIED | `SnapshotSummaryService` | Current PR + seed + context → summary JSON | Narasi tetap probabilistik |
| Reference sanitization | IMPLEMENTED_AND_VERIFIED | Sanitizer discussion/whatChanged/outcome | LLM refs → valid refs/fallback | Memeriksa keberadaan, bukan dukungan semantik |
| Visualization | IMPLEMENTED_NOT_VERIFIED | Timeline, discussion cards, rationale, raw JSON | Snapshot artifacts → UI | Tree/repo viewer tidak dirender pada view utama |
| Quantitative evaluation | IMPLEMENTED_NOT_VERIFIED | `RationaleEvaluationService` + Python | Reviewed inputs → metrics artifacts | Human review tetap wajib |
| Ingestion trigger | IMPLEMENTED_NOT_VERIFIED | Manual trigger dan webhook | HTTP POST → ingestion run | Scheduler internal tidak tersedia |
| GitHub webhook | PARTIALLY_IMPLEMENTED | Mode issue untuk merged PR | Webhook payload → ingestion | Sinkron; belum HMAC GitHub |
| Automated tests | NOT_IMPLEMENTED_AT_BASELINE | Tidak ditemukan baseline suite | — | Hanya lint/type/build dan evaluator manual |

> Tabel di atas sengaja mempertahankan status baseline pada commit audit. Status
> tersebut tidak boleh diganti karena berfungsi sebagai bukti gap sebelum
> implementasi revisi.

## Status Penerapan Setelah Revisi

| Kebutuhan | Status revisi | Implementasi | Output yang dapat diperiksa | Batasan |
| --- | --- | --- | --- | --- |
| Function identification | IMPLEMENTED_HEURISTICALLY | `identifyFunctionChanges()` membentuk `FunctionIdentityRecord` dari repository, file, dan callable bernama | `02-function-granularity/function-change-instances.json` | Regex multi-language terbatas; hasil dapat `unresolved` |
| Function version identity | IMPLEMENTED | Setiap change memiliki objek `beforeVersion` dan `afterVersion` beserta ID, signature, side, range, snippet, dan commit | `02-function-granularity/function-history-example.json` | Before/after adalah sisi patch; parent tree belum diambil ulang |
| Function patch mapping | IMPLEMENTED | Hunk index, header, old/new range, added/deleted count, dan hunk evidence ref disimpan pada `affectedHunks` | `04-real-case-study/function-change-mapping.json` | Range fungsi penuh masih estimasi hunk |
| Cross-PR function lineage | IMPLEMENTED_LIMITED | `buildFunctionLineages()` mengelompokkan stable function ID dan mengurutkan change/version berdasarkan commit time | `02-function-granularity/function-lineages.json` | Rename, move, split, dan merge tidak dihubungkan otomatis |
| Developer visualization | IMPLEMENTED_AND_VERIFIED | `FunctionEvolutionExplorer` menampilkan tab mapped/unresolved, search, unresolved boundary, kronologi commit, snippet before/after, dan rationale evidence | Halaman detail snapshot | `outside_function` disimpan tetapi tidak ditampilkan; snapshot besar memerlukan perhatian performa |

## Bukti Artefak Sebelum Revisi

Tiga snapshot aktual ditemukan di `storage/history-snapshots/`:

1. `microsoft/vscode`, termasuk PR #166126;
2. `nodejs/node`, termasuk PR #41749;
3. `vercel/next.js`, termasuk PR #95065.

Setiap snapshot memiliki `history.json`, shallow clone, `summary/index.json`,
summary Markdown, dan `ast-with-rationale.json`. Artefak tersebut adalah output
lama dan tidak boleh dianggap sebagai output pipeline sesudah revisi.

## Kesimpulan Audit

Arsitektur yang ada dapat dipertahankan. Perbaikan minimum yang diperlukan
adalah menambahkan analisis hunk/function secara lokal, mempertahankan setiap
change instance, memperluas context pack dan final summary dengan metadata
function-level, serta menambahkan test fixture. Database migration tidak wajib
untuk tahap pertama karena kolom `raw` dan JSON summary sudah dapat membawa
atribut tambahan secara backward-compatible.

