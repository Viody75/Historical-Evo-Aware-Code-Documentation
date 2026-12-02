# 3. Identifikasi Fungsi

```mermaid
flowchart LR
  A[(Unified diff)] --> B[Parse hunk & line range]
  B --> C{Signature found?}
  C -->|yes| D[Mapped function]
  C -->|config/import| E[Outside function]
  C -->|ambiguous| F[Unresolved]
  D --> G[(FunctionChange)]
  E --> G
  F --> G

  classDef process fill:#dbeafe,stroke:#2563eb;
  classDef data fill:#dcfce7,stroke:#16a34a;
  class B,C,D,E,F process;
  class A,G data;
```

Tidak semua changed line diasumsikan berada di dalam fungsi; status non-function dan unresolved adalah hasil yang sah.
