# 8. LLM dan Validasi Bukti

```mermaid
flowchart LR
  A[(Metrics + seeds)] --> C[Build context pack]
  B[(Discussion + retrieval)] --> C
  C --> D[LLM structured output]
  D --> E[Schema validation]
  E --> F[Evidence allow-list]
  F --> G[(Sanitized summary)]

  classDef process fill:#dbeafe,stroke:#2563eb;
  classDef data fill:#dcfce7,stroke:#16a34a;
  class C,D,E,F process;
  class A,B,G data;
```

LLM menambahkan narasi before/after/rationale. Label, identity, significance, commit, dan evidence scope tetap berasal dari proses deterministik.
