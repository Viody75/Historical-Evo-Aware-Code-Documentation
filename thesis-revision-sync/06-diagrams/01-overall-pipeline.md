# 1. Overall Historical Repo Context Engineering

```mermaid
flowchart LR
  A[(GitHub history)] --> B[Normalize & clean]
  B --> C[Deterministic analysis]
  C --> D[Function-scoped seeds]
  B --> E[(PostgreSQL FTS)]
  D --> F[LLM structured generation]
  E --> F
  F --> G[(Validated historical data)]

  classDef process fill:#dbeafe,stroke:#2563eb;
  classDef data fill:#dcfce7,stroke:#16a34a;
  class B,C,D,F process;
  class A,E,G data;
```

Alur aktual. LLM menerima observasi deterministik dan retrieval context, lalu outputnya disanitasi sebelum menjadi data final.
