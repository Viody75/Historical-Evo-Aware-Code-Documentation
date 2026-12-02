# Model Arsitektur 4+1 Repository History Analyzer

## 1. Tujuan dan Ruang Lingkup

Dokumen ini menjelaskan arsitektur **Repository History Analyzer** menggunakan
model *4+1 Architectural View*. Model ini memakai satu skenario sebagai
pengikat empat sudut pandang arsitektur:

1. **Scenario view (+1)** menjelaskan aktor dan kebutuhan sistem melalui
   use-case diagram.
2. **Logical view** menjelaskan struktur data dan relasi objek melalui class
   diagram.
3. **Development view** menjelaskan organisasi komponen implementasi melalui
   component diagram.
4. **Process view** menjelaskan interaksi runtime melalui sequence diagram.
5. **Physical view** menjelaskan penempatan sistem dan dependensi eksternal
   melalui deployment diagram.

Skenario utama yang digunakan sebagai pengikat adalah:

> Pengguna atau pemicu otomatis memilih histori pull request GitHub, sistem
> mengambil issue, diskusi, commit, dan patch, membentuk snapshot, menghitung
> analisis deterministik, mengambil konteks temporal, menghasilkan serta
> memvalidasi ringkasan berbasis LLM, kemudian menampilkan evolusi perubahan
> yang dapat ditelusuri kembali ke evidence.

### Ringkasan 4+1 dalam sekali lihat

| View | Pertanyaan utama | Fokus sistem |
| --- | --- | --- |
| Scenario (+1) | Siapa menggunakan sistem dan untuk tujuan apa? | Analisis histori, ingestion otomatis, evaluasi, dan integrasi eksternal |
| Logical | Data apa yang membentuk histori dan hasil analisis? | PR, diskusi, commit, patch, seed, summary, dan dokumen RAG |
| Development | Komponen kode mana yang menjalankan tanggung jawab tersebut? | UI, API routes, service, analisis lokal, dan persistence adapter |
| Process | Bagaimana komponen berinteraksi selama satu proses analisis? | Ingestion, snapshot, retrieval, generasi, sanitasi, dan visualisasi |
| Physical | Di mana komponen dijalankan dan data disimpan? | Browser, Next.js Node.js, filesystem, PostgreSQL, GitHub, dan OpenAI |

## 2. Scenario View (+1): Use-Case Diagram

Scenario view menjadi dasar penurunan empat view lainnya. Aktor utama adalah
pengguna/peneliti, sedangkan scheduler, webhook GitHub, dan client eksternal
menjadi pemicu alternatif. GitHub dan OpenAI merupakan sistem eksternal yang
mendukung use case.

```mermaid
flowchart LR
    USER["Aktor: Pengguna / Peneliti"]
    SCHED["Aktor: Scheduler Eksternal"]
    HOOK["Aktor: GitHub Webhook"]
    CLIENT["Aktor: Client Eksternal"]
    GH["Sistem Eksternal: GitHub"]
    AI["Sistem Eksternal: OpenAI"]

    subgraph SYSTEM["Repository History Analyzer"]
        UC1(["Memilih repositori atau PR acuan"])
        UC2(["Mengambil dan menormalisasi histori GitHub"])
        UC3(["Membuat snapshot histori dan clone repositori"])
        UC4(["Menghasilkan summary dan rationale"])
        UC5(["Menelusuri timeline evolusi dan evidence"])
        UC6(["Mengevaluasi kualitas rationale"])
        UC7(["Menjalankan ingestion inkremental"])
        UC8(["Mengakses history trail terstruktur"])
        UC9(["Membangun ulang indeks RAG"])
    end

    USER --> UC1
    USER --> UC4
    USER --> UC5
    USER --> UC6
    USER --> UC9
    SCHED --> UC7
    HOOK --> UC7
    CLIENT --> UC8

    UC1 --> UC2
    UC7 --> UC2
    UC2 --> UC3
    UC3 --> UC4
    UC4 --> UC5
    UC4 --> UC6
    UC9 --> UC4

    UC2 --> GH
    UC3 --> GH
    UC4 --> AI
```

*Gambar 1. Scenario view Repository History Analyzer (sumber: hasil
perancangan berdasarkan implementasi sistem).*

### Makna use case

- **Jalur interaktif:** pengguna memilih repositori atau merged PR acuan,
  membentuk snapshot, lalu membaca timeline, diskusi, rationale, dan patch.
- **Jalur otomatis:** scheduler eksternal atau webhook memanggil ingestion
  inkremental dalam mode `backfill`, `forward`, atau `issue`.
- **Jalur analitis:** summary menggabungkan metrik dan seed deterministik,
  konteks temporal PostgreSQL, serta narasi terstruktur dari LLM.
- **Jalur evaluasi:** pengguna meninjau ground truth dan menjalankan pengukuran
  rationale; human review tetap diperlukan.
- **Jalur integrasi:** client eksternal membaca history trail yang telah
  diperkaya rationale, contrast, dan significance. VS Code extension client
  belum menjadi bagian runtime saat ini.

## 3. Logical View: Class Diagram

Logical view menunjukkan objek domain utama. `HistoricalExportPayload` menjadi
akar data histori. Setiap PR memiliki diskusi dan commit, sedangkan setiap
commit memiliki perubahan file. Analisis lokal membentuk metrik dan seed;
hasil LLM yang telah divalidasi disimpan sebagai `GeneratedIssueSummary`.

```mermaid
classDiagram
    class HistoricalExportPayload {
        +string repo
        +string fetchedAt
        +string exportType
        +HistoricalIssueEntry[] issues
    }

    class HistoricalIssueEntry {
        +number issueNumber
        +string title
        +string url
        +string createdAt
        +string summary
        +HistoricalDiscussionEntry[] discussion
        +HistoricalCommitEntry[] commits
    }

    class HistoricalDiscussionEntry {
        +number id
        +string type
        +string author
        +string createdAt
        +string url
        +string body
    }

    class HistoricalCommitEntry {
        +string sha
        +string message
        +string author
        +string committedAt
        +string url
        +Diff[] codeChanges
    }

    class Diff {
        +string filename
        +string patch
    }

    class IssueMetrics {
        +number discussionCount
        +number commitCount
        +number fileChangedCount
        +number codeChangeCount
        +number additions
        +number deletions
        +number hunkCount
    }

    class SummaryChangeContrastSeed {
        +string change
        +string significance
        +string group
        +string reason
        +string[] relatedCommitIds
        +string[] evidenceRefs
        +string evidenceSource
    }

    class SummaryChangeSize {
        +string level
        +string rationale
    }

    class GeneratedIssueSummary {
        +number issueNumber
        +string background
        +SummaryDiscussionNarrative[] discussionNarratives
        +SummaryWhatChangedEntry[] whatChanged
        +SummaryChangeContrastEntry[] changeContrast
        +SummaryChangeSize changeSize
        +IssueMetrics metrics
        +string markdown
        +string generatedAt
        +string model
    }

    class SummaryDiscussionNarrative {
        +string narrative
        +string outcome
        +string[] participants
        +string[] evidenceRefs
        +string[] relatedCommitIds
    }

    class SummaryWhatChangedEntry {
        +string change
        +string rationale
        +string[] relatedCommitIds
        +string[] evidenceRefs
        +string evidenceSource
    }

    class SummaryChangeContrastEntry {
        +string change
        +string significance
        +string group
        +string before
        +string after
        +string rationale
        +string[] relatedCommitIds
        +string[] evidenceRefs
        +string evidenceSource
    }

    class RagDocument {
        +string id
        +string kind
        +number issueNumber
        +string commitSha
        +string filename
        +string title
        +string content
        +string[] evidenceRefs
        +object metadata
    }

    class SnapshotRecord {
        +string id
        +string repoName
        +string requestedBranchRef
        +string storedBranchRef
        +string createdAt
        +string historyFile
        +string repoDir
    }

    HistoricalExportPayload "1" *-- "1..*" HistoricalIssueEntry : issues
    HistoricalIssueEntry "1" *-- "0..*" HistoricalDiscussionEntry : discussion
    HistoricalIssueEntry "1" *-- "1..*" HistoricalCommitEntry : commits
    HistoricalCommitEntry "1" *-- "0..*" Diff : codeChanges
    HistoricalIssueEntry ..> IssueMetrics : dihitung dari
    HistoricalIssueEntry ..> SummaryChangeContrastSeed : diinferensikan dari patch
    HistoricalIssueEntry ..> GeneratedIssueSummary : diringkas menjadi
    SummaryChangeContrastSeed ..> SummaryChangeContrastEntry : dilengkapi narasi
    GeneratedIssueSummary "1" *-- "0..*" SummaryDiscussionNarrative
    GeneratedIssueSummary "1" *-- "0..*" SummaryWhatChangedEntry
    GeneratedIssueSummary "1" *-- "0..*" SummaryChangeContrastEntry
    GeneratedIssueSummary "1" *-- "1" SummaryChangeSize
    HistoricalIssueEntry ..> RagDocument : diindeks sebagai
    GeneratedIssueSummary ..> RagDocument : diindeks ulang sebagai
    SnapshotRecord "1" o-- "1" HistoricalExportPayload : menyimpan history.json
    SnapshotRecord "1" o-- "0..*" GeneratedIssueSummary : menyimpan artefak
```

*Gambar 2. Logical view dalam bentuk class diagram (sumber: hasil perancangan
berdasarkan kontrak data sistem).*

### Aturan logis utama

1. Identitas evidence menggunakan pola `issue:<number>`,
   `issue_comment:<id>`, `review_comment:<id>`, `commit:<sha>`, dan
   `patch:<sha>:<filename>`.
2. Seed menentukan `change`, `significance`, `group`, commit, dan evidence;
   LLM hanya melengkapi narasi `before`, `after`, dan `rationale` pada
   `changeContrast`.
3. Evidence keluaran LLM divalidasi terhadap data yang benar-benar tersedia.
4. Dokumen masa depan hanya dapat digunakan untuk `retrospectiveOutcomes`,
   bukan sebagai alasan awal perubahan.
5. `ast-with-rationale.json` pada implementasi saat ini merupakan history tree,
   bukan Abstract Syntax Tree bahasa pemrograman formal.

## 4. Development View: Component Diagram

Development view mengabstraksikan implementasi menjadi tujuh komponen utama.
Seluruh komponen berada dalam satu aplikasi Next.js dengan pola
backend-for-frontend. Nama file dan class tidak ditampilkan di dalam diagram
agar hubungan antartanggung jawab dapat dipahami terlebih dahulu; pemetaan ke
implementasi diberikan pada tabel setelah diagram.

```mermaid
flowchart LR
    REQUESTS(["Requests<br/>Pengguna / Scheduler / Webhook"])
    GITHUB["GitHub API<br/>& Repository"]
    OPENAI["OpenAI<br/>Responses API"]
    MANAGED_DATA[("Managed Data<br/>Filesystem & PostgreSQL")]

    subgraph APP["«Component» Repository History Analyzer"]
        GATEWAY["«Component»<br/>Web & API Gateway"]
        INGEST["«Component»<br/>Ingestion Service"]
        PROCESSOR["«Component»<br/>Deterministic Processor"]
        SUMMARY["«Component»<br/>Summary & RAG Orchestrator"]
        VIEWER["«Component»<br/>History Visualization"]
        EVALUATION["«Component»<br/>Evaluation Service"]
        PERSISTENCE["«Component»<br/>Persistence Adapter"]

        GATEWAY --> INGEST
        GATEWAY --> SUMMARY
        GATEWAY --> VIEWER
        GATEWAY --> EVALUATION
        INGEST -->|normalized history| PROCESSOR
        PROCESSOR -->|metrics & seed| SUMMARY
        INGEST --> PERSISTENCE
        SUMMARY <--> PERSISTENCE
        VIEWER --> PERSISTENCE
        EVALUATION <--> PERSISTENCE
    end

    REQUESTS --> GATEWAY
    INGEST <-->|issue, discussion,<br/>commit, patch| GITHUB
    SUMMARY <-->|prompt &<br/>structured output| OPENAI
    PERSISTENCE <-->|history, snapshot,<br/>summary, RAG| MANAGED_DATA
```

*Gambar 3. Development view dalam bentuk component diagram (sumber: hasil
perancangan berdasarkan struktur modul implementasi).*

### Tanggung jawab komponen

| Komponen | Tanggung jawab utama | Implementasi utama |
| --- | --- | --- |
| Web & API Gateway | Menerima interaksi pengguna dan request HTTP dari scheduler, webhook, atau client eksternal | `app/page.tsx`, snapshot page, dan `app/api/**/route.ts` |
| Ingestion Service | Memilih PR, mengambil data GitHub, melakukan hydration, normalisasi, dan membuat snapshot | `GitHubIngestionService`, `GitHubHistoryApi` |
| Deterministic Processor | Menghitung metrik, ukuran perubahan, jenis perubahan, signifikansi, seed, dan evidence awal | `issueAnalysis.ts`, `changeSignificanceRules.ts` |
| Summary & RAG Orchestrator | Mengambil konteks temporal, menyusun prompt, memanggil LLM, menyanitasi evidence, dan membentuk summary | `SnapshotSummaryService`, `RagDocumentBuilder`, `historySummary.ts` |
| History Visualization | Menyajikan timeline evolusi, diskusi, rationale, significance, patch, dan raw JSON | `HistorySnapshotViewer`, `EvolutionTimelineViewer` |
| Function Evolution Explorer | Menyajikan function identity, before/after version, hunk mapping, evidence, dan cross-PR lineage | `FunctionEvolutionExplorer`, `functionGranularity.ts` |
| Evaluation Service | Membentuk data evaluasi, menerima ground truth hasil review, dan menjalankan evaluator kuantitatif | `RationaleEvaluationService`, `scripts/evaluate-rationales.py` |
| Persistence Adapter | Menyatukan akses ke workspace file dan PostgreSQL | `SnapshotWorkspaceStore`, `IngestionWorkspaceStore`, `PostgresHistoryStore` |

## 5. Process View: Sequence Diagram

Process view memakai jalur ingestion server sebagai skenario end-to-end karena
jalur ini mencakup pengambilan GitHub, snapshot, analisis deterministik, RAG,
LLM, sanitasi evidence, persistence, dan penyajian hasil.

```mermaid
sequenceDiagram
    autonumber
    actor Trigger as Pengguna / Scheduler / Webhook
    participant API as Ingestion API
    participant Ingest as GitHubIngestionService
    participant GitHub as GitHub API & Git
    participant Workspace as Workspace Stores
    participant Local as Analisis Deterministik
    participant DB as PostgreSQL
    participant Summary as SnapshotSummaryService
    participant LLM as OpenAI Responses API
    participant View as Snapshot Page / UI
    actor Reader as Pengguna

    Trigger->>API: POST trigger (repo, mode, batch, opsi summary)
    API->>Ingest: run(input)
    Ingest->>Workspace: baca manifest dan history kumulatif
    Ingest->>GitHub: cari merged PR atau ambil issue tertentu
    GitHub-->>Ingest: issue/PR terpilih

    loop Setiap PR
        Ingest->>GitHub: ambil komentar, review, commit, dan detail PR
        Ingest->>GitHub: ambil patch setiap commit
        GitHub-->>Ingest: data GitHub terhidrasi
        Ingest->>Ingest: filter dan normalisasi HistoricalIssueEntry
    end

    Ingest->>Workspace: merge histori dan buat snapshot
    Workspace->>GitHub: shallow clone branch repositori
    GitHub-->>Workspace: clone repository

    opt DATABASE_URL tersedia
        Ingest->>DB: indeks issue, discussion, commit, patch sebagai rag_documents
    end

    opt Summary diaktifkan dan OPENAI_API_KEY tersedia
        Ingest->>Summary: generateArtifacts(payload, snapshot)
        loop Setiap PR secara kronologis
            Summary->>Local: hitung metrics, changeSize, dan seed
            Local-->>Summary: fakta deterministik dan evidenceRefs
            opt PostgreSQL tersedia
                Summary->>DB: full-text retrieval, kecualikan PR saat ini
                DB-->>Summary: konteks past/future + score + evidence
            end
            Summary->>LLM: current PR + seed + konteks retrieval
            LLM-->>Summary: structured narrative JSON
            Summary->>Summary: validasi struktur, sanitize evidence, merge seed
        end
        Summary->>Workspace: simpan index.json, Markdown, dan history tree
    end

    Ingest->>Workspace: simpan manifest dan history kumulatif
    opt DATABASE_URL tersedia
        Ingest->>DB: persist run, snapshot, histori, summary, dan tree
    end
    Ingest-->>API: status run, snapshot, dan persistence
    API-->>Trigger: respons ingestion

    Reader->>View: buka halaman snapshot
    View->>Workspace: baca history dan summary artifacts
    Workspace-->>View: payload, summary, dan retrieval trace
    View-->>Reader: timeline evolusi, rationale, significance, dan evidence
```

*Gambar 4. Process view ingestion hingga visualisasi snapshot (sumber: hasil
perancangan berdasarkan alur runtime sistem).*

### Kondisi alternatif penting

- Tanpa `DATABASE_URL`, snapshot dan summary masih dapat berjalan, tetapi
  temporal retrieval serta persistence relasional tidak tersedia.
- Tanpa `OPENAI_API_KEY`, ingestion dan snapshot tetap berhasil, tetapi summary
  generatif dilewati.
- Kegagalan summary atau PostgreSQL dicatat sebagai pesan yang dapat dicoba
  kembali; kegagalan pengambilan data utama atau pembuatan snapshot menggagalkan
  run.
- Summary lama dapat digunakan kembali apabila `sourceFingerprint` dan model
  tidak berubah.

## 6. Physical View: Deployment Diagram

Physical view mengabstraksikan deployment menjadi node client, runtime aplikasi,
workspace, dan tiga layanan eksternal. Detail secret serta konfigurasi instance
tidak ditampilkan di dalam diagram, tetapi tetap dijelaskan pada tabel. Diagram
ini menggambarkan target runtime dari `apphosting.yaml`, bukan bukti bahwa
deployment produksi telah diverifikasi.

```mermaid
flowchart LR
    subgraph CLIENT["«Device» Client Device"]
        CLIENT_APP["«Artifact»<br/>Web Browser / API Client"]
    end

    AUTOMATION["«External Node»<br/>Scheduler / GitHub Webhook"]

    subgraph HOSTING["Application Hosting"]
        subgraph RUNTIME["«Processor» Next.js Node.js Runtime"]
            APP["«Artifact»<br/>Repository History Analyzer"]
            TOOLS["«Artifact»<br/>Git & Python Runtime Tools"]
        end

        WORKSPACE[("«Storage»<br/>Snapshot Workspace<br/>history, clone, summary, evaluation")]
    end

    GITHUB["«External Service»<br/>GitHub API & Repository"]
    OPENAI["«External Service»<br/>OpenAI Responses API"]
    POSTGRES[("«Database»<br/>PostgreSQL<br/>optional")]

    CLIENT_APP -->|HTTPS| APP
    AUTOMATION -->|HTTPS| APP
    APP -->|file I/O| WORKSPACE
    APP -->|subprocess| TOOLS
    APP -->|REST / Git HTTPS| GITHUB
    APP -->|REST HTTPS| OPENAI
    APP -->|TLS| POSTGRES
```

*Gambar 5. Physical view dalam bentuk deployment diagram (sumber: hasil
perancangan berdasarkan konfigurasi target runtime).*

### Karakteristik deployment

| Elemen | Karakteristik aktual |
| --- | --- |
| Runtime aplikasi | Next.js `16.2.4` pada Node.js; API yang mengakses file, Git, database, atau subprocess memerlukan runtime server |
| Skalabilitas target | `minInstances: 0`, `maxInstances: 10`, concurrency 80, CPU 1, memory 1024 MiB berdasarkan `apphosting.yaml` |
| Filesystem | Menyimpan snapshot, clone, summary, dan evaluation; durabilitas dan konsistensi lintas instance bergantung platform deployment |
| PostgreSQL | Opsional melalui `DATABASE_URL`; menyimpan histori, hasil analisis, dan indeks full-text RAG |
| GitHub | Sumber issue/PR, komentar, review, commit, patch, metadata branch, dan clone repository |
| OpenAI | Menghasilkan narasi terstruktur; tidak menghitung metrik atau mengganti seed deterministik |
| Python | Diperlukan oleh evaluator kuantitatif yang menjalankan `scripts/evaluate-rationales.py` sebagai subprocess |

> **Implikasi deployment:** karena target dapat memiliki lebih dari satu
> instance, filesystem lokal tidak boleh diasumsikan sebagai shared storage
> permanen. Untuk deployment produksi multi-instance, artefak snapshot perlu
> ditempatkan pada persistent/shared storage atau proses harus diarahkan ke satu
> instance yang memiliki volume persisten.

## 7. Keterlacakan Antar-View

Tabel berikut menunjukkan bahwa kelima diagram menggambarkan sistem yang sama,
bukan lima rancangan yang terpisah.

| Skenario/use case | Objek logical | Komponen development | Proses runtime | Node physical |
| --- | --- | --- | --- | --- |
| Mengambil histori GitHub | `HistoricalIssueEntry`, `HistoricalDiscussionEntry`, `HistoricalCommitEntry`, `Diff` | `GitHubHistoryApi`, GitHub proxy, `GitHubIngestionService` | Seleksi, hydration, filter, normalisasi | Next.js runtime ↔ GitHub Cloud |
| Membuat snapshot | `HistoricalExportPayload`, `SnapshotRecord` | `SnapshotWorkspaceStore`, `IngestionWorkspaceStore` | Merge, tulis `history.json`, shallow clone | Next.js runtime ↔ local/shared filesystem dan GitHub |
| Menghasilkan summary | `IssueMetrics`, `SummaryChangeContrastSeed`, `GeneratedIssueSummary` | `issueAnalysis`, `SnapshotSummaryService`, `PostgresHistoryStore` | Hitung lokal, retrieve context, panggil LLM, sanitize, merge | Next.js runtime ↔ PostgreSQL ↔ OpenAI |
| Menelusuri evolusi | `GeneratedIssueSummary`, evidence refs, history tree | snapshot API, `HistorySnapshotViewer`, `EvolutionTimelineViewer` | Baca artefak dan render timeline | Browser ↔ Next.js runtime ↔ storage |
| Mengevaluasi rationale | ground truth, generated comparison, evaluation artifact | `RationaleEvaluationService`, Python evaluator | Bentuk draft, review, hitung metrik, simpan hasil | Browser ↔ Next.js runtime ↔ Python ↔ filesystem |
| Mengakses history trail | issue, commit, change, rationale, contrast, significance | extension history-trail API, `PostgresHistoryStore` | Query terfilter dan gabungkan hasil analisis | Client eksternal ↔ Next.js runtime ↔ PostgreSQL |

## 8. Batas Arsitektur yang Perlu Dicatat dalam Tesis

1. PostgreSQL dan OpenAI bersifat opsional; snapshot file merupakan jalur dasar
   agar sistem tetap dapat digunakan ketika keduanya tidak tersedia.
2. Scheduler internal belum tersedia. Ingestion terjadwal membutuhkan scheduler
   platform atau layanan eksternal.
3. Webhook masih diproses sinkron dan belum memverifikasi signature HMAC GitHub.
4. Temporal RAG masih menggunakan PostgreSQL full-text search dan substring
   fallback, bukan semantic/vector retrieval.
5. History tree tersedia, tetapi belum merupakan AST formal atau code graph.
6. Beberapa endpoint snapshot dan GitHub proxy belum memiliki autentikasi
   aplikasi yang memadai untuk deployment produksi terbuka.
7. Clone snapshot memakai shallow clone sehingga bukan salinan seluruh histori
   Git repository.
8. Komponen tree mapping dan repository viewer masih tersedia dalam kode, tetapi
   tidak dirender pada halaman snapshot utama saat ini.

## 9. Sumber Implementasi

Diagram dalam dokumen ini diturunkan dari implementasi berikut:

- `app/history-viewer/types.ts` — kontrak logical/domain.
- `app/history-viewer/server/GitHubIngestionService.ts` — orkestrasi ingestion.
- `app/history-viewer/server/SnapshotSummaryService.ts` — retrieval, LLM,
  sanitasi evidence, dan pembentukan summary.
- `app/history-viewer/server/PostgresHistoryStore.ts` — persistence dan
  PostgreSQL full-text retrieval.
- `app/history-viewer/server/SnapshotWorkspaceStore.ts` dan
  `IngestionWorkspaceStore.ts` — persistence berbasis file.
- `app/history-viewer/components/HistorySnapshotWorkspace.tsx` dan
  `EvolutionTimelineViewer.tsx` — penyajian evolusi.
- `app/api/**/route.ts` — boundary HTTP aplikasi.
- `apphosting.yaml` — konfigurasi target runtime dan secret.
