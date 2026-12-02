# 6. Seed Deterministik

```mermaid
flowchart LR
  A[(Changed hunk)] --> B[Detect change kind]
  C[(Function mapping)] --> D[Build instance key]
  B --> D
  D --> E[Apply significance rule]
  E --> F[(Seed + evidence refs)]
  F --> G[Optional presentation grouping]

  classDef process fill:#dbeafe,stroke:#2563eb;
  classDef data fill:#dcfce7,stroke:#16a34a;
  class B,D,E,G process;
  class A,C,F data;
```

Grouping presentasi berada setelah seed; `changeId` dan evidence mapping individual tidak dihapus.
