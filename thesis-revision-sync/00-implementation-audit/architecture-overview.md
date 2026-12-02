# Baseline Architecture Overview

```mermaid
flowchart LR
    A[User / Scheduler / Webhook] --> B[Next.js UI and API]
    B --> C[GitHub acquisition]
    C --> D[HistoricalExportPayload]
    D --> E[Filesystem snapshot]
    D --> F[Deterministic PR-level analysis]
    D --> G[(PostgreSQL)]
    G --> H[Temporal lexical retrieval]
    F --> I[Prompt context]
    H --> I
    I --> J[OpenAI structured generation]
    J --> K[Reference sanitization and merge]
    K --> L[Summary, history tree, timeline]
    K --> G
```

## Architectural Decisions Observed

- Next.js digunakan sebagai presentation layer dan backend-for-frontend.
- Snapshot filesystem adalah persistence dasar; PostgreSQL bersifat opsional.
- PR adalah grouping unit dan unit summary pada baseline.
- Metrik dan label perubahan dibuat lokal; LLM mengisi narasi.
- Retrieval bersifat lexical dan temporal, bukan vector semantic search.
- Evidence reference menggunakan ID stabil ke issue, discussion, commit, dan
  patch, tetapi belum memiliki scope fungsi atau hunk.

## Baseline Data Boundary

```text
repository
└── pull request
    ├── discussion entries
    └── commits
        └── changed files
            └── patch text
```

Function atau callable belum menjadi entity pada baseline.

