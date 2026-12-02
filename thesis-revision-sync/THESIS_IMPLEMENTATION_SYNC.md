# Historical Autodocs — Thesis Implementation Synchronization Report

## 1. Executive Summary

Audit menemukan bahwa Historical Autodocs telah mengumpulkan issue/PR, discussion, commit, patch, menghitung metrik deterministik, melakukan PostgreSQL Full-Text Search (FTS), menghasilkan narasi terstruktur dengan LLM, dan menyaring evidence references. Namun seed perubahan sebelumnya di-key hanya berdasarkan kategori. Akibatnya, perubahan dengan jenis sama pada fungsi/file/commit berbeda dapat digabung dan kehilangan identitas individual.

Revisi ini menambahkan analisis function/hunk yang backward-compatible, identitas logical function/version/change, status mapping dan confidence, seed per instance, context pack yang mempertahankan function metadata, serta delapan functional tests. Tidak ada migration database dan snapshot/hasil evaluasi lama tidak ditimpa.

Kasus nyata `vercel/next.js#95065` diproses dari snapshot tersimpan: 21 hunk menjadi 21 function-scope instances, terdiri dari 6 `mapped` dan 15 `unresolved`, kemudian menghasilkan 29 seed per-instance. Output LLM lama tetap dipertahankan sebagai baseline pre-revision. Pipeline baru dijalankan ulang pada 2 Desember 2026 WITA dan menghasilkan summary function-aware terpisah; evaluasi baseline tidak dijalankan ulang.

## 2. Versi Implementasi dan Audit

- Audit/revision date: 1 Desember 2026, Asia/Makassar.
- Baseline branch: `master`.
- Baseline HEAD: `b2bcec66fc5ed1496c2d564f7fd3bc04d506aa83`.
- Baseline subject: `evaluation service`.
- Runtime audit: Node.js 24.7.0, npm 11.5.1, Python 3.14.0, Git 2.47.0.
- Next.js 16.2.4, React 19.2.4, TypeScript 5.x, PostgreSQL client `pg` 8.23.x.
- Secrets terdeteksi sebagai nama environment key saja; tidak ada value credential yang diekspor.

Manifest lengkap tersedia pada `00-implementation-audit/version-manifest.json`.

## 3. Arsitektur Implementasi Awal

Sistem awal memiliki lima area utama:

1. **Acquisition:** GitHub service mengambil PR/issue, comments, review comments, commit, file, dan patch.
2. **Snapshot:** payload normal, repository clone, metadata, summary, AST-like navigation tree, dan evaluation artifacts disimpan per snapshot.
3. **Deterministic analysis:** metrics, change size, change category, significance, dan seed dihitung lokal.
4. **Context and generation:** query temporal dibuat, PostgreSQL FTS mengambil context, lalu OpenAI Responses API menghasilkan JSON terstruktur.
5. **Validation/presentation:** evidence refs disanitasi, Markdown dirender lokal, dan data divisualisasikan di History Viewer.

Unit output utamanya adalah Pull Request (`GeneratedIssueSummary`). PostgreSQL menyimpan dokumen RAG, run/snapshot, dan summary; tidak ada model fungsi ter-normalisasi.

## 4. Persyaratan Revisi Tesis

Revisi membutuhkan traceability di bawah tingkat PR: fungsi yang berubah, versi before/after, individual change instance, lineage lintas revisi, evidence scope, dan rationale yang tidak digeneralisasi ke semua fungsi. Seed dengan kategori sama harus tetap terpisah. Kasus GitHub nyata, test execution, diagram, dampak evaluasi, dan bukti yang hilang juga harus terdokumentasi tanpa fabrikasi.

## 5. Gap Sebelum Revisi

| Kebutuhan | Kondisi awal | Risiko |
|---|---|---|
| Function identity | tidak ada | perubahan hanya dapat ditelusuri pada PR/file patch |
| Function version | tidak ada | before/after fungsi tidak eksplisit |
| Individual change | seed di-map per category | evidence banyak fungsi dapat bergabung |
| Non-function state | tidak eksplisit | import/config dapat dipersepsikan sebagai function change |
| Ambiguity | tidak tercatat | rename/move berpotensi salah diasosiasikan |
| Function context untuk LLM | tidak ada | narasi tetap PR-centric |
| Test skenario revisi | tidak ada | perilaku baru belum diverifikasi |
| Evaluation compatibility | tidak dibedakan | skor lama dapat keliru diklaim sebagai hasil revisi |

Gap dan alternatif lengkap terdapat pada `01-gap-analysis/`.

## 6. Perbaikan yang Diimplementasikan

- parser unified diff per hunk dan nomor baris;
- heuristic callable detection multi-language terbatas;
- logical `functionId`, before/after version IDs, dan `changeId`;
- objek `FunctionIdentityRecord`, `beforeVersion`, dan `afterVersion`;
- `buildFunctionLineages()` untuk indeks perubahan/version kronologis lintas PR;
- `mapped`, `outside_function`, dan `unresolved` beserta confidence/method;
- hunk ranges, snippets, added/deleted counts, dan evidence scope;
- seed key `commit + file + hunk + category`, bukan category global;
- function instances dan seed metadata masuk ke prompt context;
- final/reused summary memuat `functionChangeInstances`;
- evidence sanitizer diekstrak menjadi pure, reusable, testable function;
- fingerprint schema dinaikkan dari 2 menjadi 4;
- test suite dan exporter studi kasus nyata.
- Function Evolution Explorer untuk developer pada halaman detail snapshot.

## 7. Mekanisme Identifikasi Fungsi

`parseUnifiedDiffHunks()` membaca header `@@ -old +new @@`, line kind, dan posisi sebelum/sesudah. Detector memeriksa signature yang berubah, header hunk, lalu baris konteks. Pola yang dikenali mencakup fungsi/metode JavaScript/TypeScript, Python, Rust, Go, dan bentuk metode umum.

Hasil tidak dipaksakan:

- `mapped`: callable bernama ditemukan;
- `outside_function`: extension non-source/config atau import/module statement yang jelas;
- `unresolved`: source hunk tidak memiliki signature cukup atau mengandung kemungkinan rename/multi-callable ambigu.

Nomor akhir fungsi adalah estimasi hunk dan diberi `rangeSource`; implementasi tidak mengklaim AST precision.

## 8. Function Version dan Historical Lineage

Logical ID dibentuk dari repository, file path, dan function name. Setiap change mapped memiliki objek identity serta objek version before/after yang memuat ID, commit, side, signature, range, snippet, dan detection method. Change ID menambahkan PR, commit, file, hunk, dan scope.

`buildFunctionLineages()` mengelompokkan mapped changes dari beberapa PR berdasarkan stable function ID, mengurutkannya dengan `committedAt`, mendeduplikasi version object, dan menghasilkan rentang first/last seen serta daftar PR. Body, parameter, atau signature dapat berubah selama nama tetap. Addition/deletion didukung bila signature tampak. Rename, relocation, split, merge, anonymous/nested functions, overload ambiguity, dan hunk multi-callable tidak dihubungkan otomatis.

Payload saat ini tidak menyimpan parent SHA; `parentCommitSha` tetap `null`. Before/after merujuk sisi patch, bukan source tree parent/head yang diambil ulang.

## 9. Function-level Evidence Mapping

Evidence dibedakan menjadi PR, discussion, commit, file patch, function, dan diff hunk scope. Function change menyimpan patch ref yang valid bagi validator serta hunk ref/lokasi presisi pada `affectedHunks`.

Patch membuktikan implementasi, bukan otomatis author intent. PR-level rationale tidak diterapkan ke setiap fungsi tanpa hubungan eksplisit. Jika bukti hanya mendukung scope lebih luas, association harus tetap luas atau diberi label inferred/unresolved.

## 10. Updated Deterministic Seed Generation

Sebelum revisi:

```text
Map<SummaryChangeKind, Seed>
```

Sesudah revisi:

```text
Map<commitSha:filePath:hunkIndex:changeKind, Seed>
```

Seed membawa identity, mapping status, confidence, before/after snippets, hunk ranges, classification reason, significance, commit IDs, dan evidence refs. LLM tidak menentukan atau mengganti field tersebut. Category grouping tetap dapat dilakukan untuk chart, tetapi setelah individual records tersimpan.

## 11. Updated Historical Repo Context Engineering Pipeline

```text
GitHub data
  -> normalization/cleaning
  -> deterministic metrics and size
  -> hunk/function analysis
  -> per-instance classification and seeds
  -> temporal PostgreSQL retrieval
  -> LLM context pack
  -> structured narrative generation
  -> evidence sanitization
  -> PR-level processed historical data
```

Pemrosesan deterministik dipilih untuk metrik, identity, label, dan ref karena repeatable, testable, murah, dan tidak bergantung variasi model. Batasannya ialah regex/threshold lokal tidak memahami semantik penuh, tidak mengatasi seluruh bahasa, dan tidak membuktikan alasan historis.

## 12. Struktur Data dan Contoh

Struktur utama:

```text
FunctionIdentity
  functionId, repository, filePath, qualifiedName

FunctionVersion
  versionId, functionId, commitSha, side, signature, range

FunctionChange
  changeId, functionId?, beforeVersionId?, afterVersionId?
  identity?, beforeVersion?, afterVersion?
  PR, commit, file, mappingStatus, confidence
  affectedHunks, snippets, evidenceRefs

FunctionLineage
  functionId, identity, firstSeenAt, lastSeenAt
  pullRequestNumbers, versions[], changes[]

ChangeSeed
  changeId, function metadata, category, significance
  reason, relatedCommitIds, evidenceRefs/source/scope
```

`function-data-schema.json` adalah ilustrasi schema. `function-change-instances.json`, `function-history-example.json`, dan `generated-seed.json` adalah actual output dari case study dan memiliki provenance metadata.

## 13. PostgreSQL Retrieval

`PostgresHistoryStore` membangun `rag_documents` dan melakukan PostgreSQL FTS. Query memakai metadata PR dan istilah historis/kode. Hasil di-rank dan diberi arah temporal relatif terhadap target.

- Past: dapat membantu menjelaskan constraint/decision sebelumnya.
- Future: hanya untuk retrospective outcome, bukan original motivation.
- Generated summaries: boleh menjadi retrieval document untuk navigasi, tetapi claim harus tetap membawa evidence refs sumber asli agar summary tidak mendukung dirinya sendiri secara sirkular.

PostgreSQL bersifat optional untuk summary generation; fallback harus terlihat pada trace retrieval.

## 14. Interaksi LLM dan Evidence Validation

LLM tetap terlibat pada bentuk akhir tingkat PR. Yang ditambahkan LLM adalah background, discussion narrative, before/after explanation, rationale, impact, testing/verification, retrospective outcome, dan notes. Yang tidak diserahkan kepada LLM ialah metrics, size, function/change IDs, label/significance, commit IDs, serta allowed evidence identity.

Data dari database yang diberikan kepada LLM adalah retrieved document content dan metadata seperti kind, issue/commit/file, title, source time, temporal direction, score/ref, dengan character budget. Validator kemudian:

- membuang evidence refs yang tidak ada pada allow-list;
- membuang discussion narrative tanpa discussion ref valid;
- membatasi retrospective outcome pada future refs;
- mengganti baris tanpa ref valid dengan commit nyata atau issue fallback dan `inferred`.

Validasi membuktikan referensi tersedia, bukan bahwa setiap claim secara semantik ter-entail oleh bukti.

### Developer visualization

Halaman detail snapshot sekarang memuat **Function Change Explorer**. Panel ini
menampilkan tab mapped/unresolved, filter PR, search, titik putus unresolved,
serta kronologi commit dengan snippet before/after dan rationale per perubahan.
`outside_function` tetap disimpan tetapi tidak ditampilkan. Lineage tidak lagi
dirender sebagai timeline tersendiri; data tersebut hanya digunakan internal
untuk membentuk urutan commit. Identity/range tetap deterministik, sedangkan
rationale LLM membawa evidence refs/source/scope yang disanitasi.

## 15. Demonstrasi End-to-End Nyata

Kasus: [`vercel/next.js#95065`](https://github.com/vercel/next.js/pull/95065), merged 22 Juni 2026, tiga commit. Masalah yang dinyatakan adalah sorting berdasarkan ID merusak locality untuk gzip; review memilih path lalu ID dan mencatat kendala `Ord` pada `AssetIdent`.

Hasil aktual post-revision deterministic analysis:

- 9 discussion entries, 3 commit, 11 file;
- 81 additions, 63 deletions, 21 hunk;
- size `large` menurut threshold lokal;
- 21 change instances: 6 mapped, 15 unresolved;
- 29 per-instance seeds;
- `item_code_and_ids` dipetakan pada dua hunk dengan logical function ID sama dan change IDs berbeda.
- empat mapped lineage group terbentuk pada snapshot; tidak ada yang melintasi lebih dari satu PR, sehingga cross-PR positive path diverifikasi oleh fixture Test 04 dan tidak diklaim dari kasus publik ini.

Raw input, discussion, patch, before/after excerpt, mapping, seed, retrieval
trace, dan claim audit berada pada `04-real-case-study/`. Output pre-revision
tetap tersedia. Run post-revision tersimpan pada snapshot dan diringkas oleh
`post-revision-generation-manifest.json`: 28 instances, empat lineage, 36
change-contrast rationale lengkap, persistence database berhasil, dan 60
dokumen RAG terindeks.

## 16. Functional Verification

Perintah aktual:

```bash
npm run test:function-granularity
npx tsc --noEmit
```

Hasil: 8 tests PASS, 0 FAIL; TypeScript compilation exit code 0. Skenario mencakup single/multiple function, kategori sama berbeda fungsi, lintas PR, missing rationale, rename ambiguity, non-function change, dan invalid evidence ref.

ESLint penuh lulus setelah dependency vendor `.venv-evaluation` dikecualikan. Production build dengan `next build --webpack` juga lulus. Default Turbopack build tidak dipakai sebagai bukti kelulusan karena berhenti pada symlink Python virtual environment yang berada di luar filesystem root Turbopack; virtual environment milik pengguna tidak diubah.

HTTP smoke test pada server produksi lokal juga lulus: halaman snapshot kasus
nyata merender tab mapped/unresolved, code history, kronologi commit, dan
rationale hasil regenerasi tanpa fallback.

Fixture tests menunjukkan behavior correctness pada input terkendali, bukan precision/recall empiris. Log dan mapping acceptance criteria tersedia di `05-testing-evidence/`.

## 17. Skenario Didukung dan Tidak Didukung

Didukung: body change, stable-name signature/parameter change, add/delete yang terlihat pada patch, separate same-category instances, stable path/name lintas PR, non-function distinction, dan evidence reference sanitation.

Terbatas/tidak didukung: rename/move/split/merge lineage, full source range, parent tree reconstruction, anonymous/nested/overloaded identity, semua bahasa, semantic evidence entailment, dan database-normalized function graph.

## 18. Dampak pada Eksperimen Sebelumnya

Tersedia sembilan PR evaluation records pada tiga repository. Stored metric engine adalah BERTScore dan macro F1 yang tercatat sekitar 0.792–0.827. Hasil tersebut berasal dari pre-revision PR-level context.

Revisi mengubah candidate-generation context dan fingerprint. Karena itu skor lama tidak boleh dianggap berlaku pada pipeline function-aware. Tidak ada evaluasi yang diregenerasi atau ditimpa. Eksperimen baru harus memiliki ID, environment, input hashes, dan anotasi sendiri.

## 19. Keterbatasan Penelitian dan Implementasi

- heuristic detection dapat menghasilkan false negative/positive;
- 15 dari 21 hunk pada case study unresolved;
- line range bukan AST-exact;
- function rationale association belum memiliki semantic classifier;
- retrieval masih lexical FTS;
- post-revision LLM output telah dijalankan, tetapi evaluasi function-aware baru
  belum dilakukan;
- benchmark lintas bahasa dan human annotation belum tersedia;
- unresolved rate satu PR bukan estimasi performa populasi.

## 20. Indeks Artefak

| Direktori | Isi |
|---|---|
| `00-implementation-audit/` | baseline, architecture, source map, inventory |
| `01-gap-analysis/` | gaps, traceability, alternatives, plan |
| `02-function-granularity/` | design, schema, actual instances/example |
| `03-context-engineering/` | stage rules dan actual JSON examples |
| `04-real-case-study/` | input/evidence/diff/output/audit #95065 |
| `05-testing-evidence/` | plan, cases, actual log/results |
| `06-diagrams/` | 10 diagram Mermaid ringkas |
| `07-implementation-changes/` | changelog, decisions, migration |
| `08-evaluation-support/` | inventory/config/impact/missing evidence |

## 21. Rekomendasi Penyesuaian Bab Tesis

| Bab | Informasi yang dapat digunakan |
|---|---|
| Bab I | scope PR/function, tujuan traceability, batas heuristic dan language support |
| Bab III | gap category aggregation, desain identity/version/change, deterministic vs LLM boundary, evaluation design |
| Bab IV | pipeline, contracts, seed algorithm, retrieval, sanitizer, diagram, dan functional tests |
| Bab V | case study #95065, claim audit, actual mapping/unresolved counts, serta eksperimen baru yang harus dipisahkan |
| Bab VI | kontribusi function-level traceability, conservative unresolved behavior, dan future work AST/semantic validation |

Dokumen ini menyediakan fakta teknis dan bukti; bukan pengganti penulisan atau interpretasi akademik peneliti.

## 22. Bukti Tambahan yang Dibutuhkan dari Peneliti

1. Human review atas claim-evidence audit dan silver ground truth.
2. Run LLM post-revision pada snapshot/experiment baru, tanpa menimpa baseline.
3. Benchmark function detection berlabel lintas bahasa.
4. Encoder/model hash dan full environment lock untuk evaluasi BERTScore.
5. Penetapan kriteria rationale completeness dan factual correctness.
6. Screenshot aplikasi post-revision bila dibutuhkan untuk laporan.
7. Keputusan apakah function identity perlu menjadi tabel database atau cukup JSON.
8. Sampel rename/move/split/merge untuk mengevaluasi parser-backed lineage pada penelitian lanjutan.

## 23. Status Penyelesaian dan Blocker

Audit, gap analysis, implementasi feasible, studi kasus nyata, functional verification, evidence export, diagram, change report, dan evaluation impact analysis telah selesai. Requirement yang belum dilakukan adalah post-revision LLM regeneration, screenshot UI, empirical function-detection benchmark, dan human claim validation. Kekurangan tersebut dinyatakan eksplisit dan tidak diganti dengan data buatan.
