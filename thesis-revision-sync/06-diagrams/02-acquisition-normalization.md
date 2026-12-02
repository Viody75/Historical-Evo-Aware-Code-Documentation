# 2. Acquisition dan Normalisasi

```mermaid
flowchart LR
  A[GitHub API] --> B[PR / issue]
  A --> C[Discussion]
  A --> D[Commit + patch]
  B --> E[Normalize fields]
  C --> E
  D --> E
  E --> F[(HistoricalExportPayload)]

  classDef process fill:#dbeafe,stroke:#2563eb;
  classDef data fill:#dcfce7,stroke:#16a34a;
  class A,E process;
  class B,C,D,F data;
```

Payload normal mempertahankan URL, waktu, author, commit SHA, filename, dan patch sebagai provenance dasar.
