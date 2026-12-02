# 4. Identitas Fungsi Lintas Revisi

```mermaid
flowchart LR
  A[PR A / commit A] --> B[(Function version A)]
  B --> C[(Logical function ID)]
  C --> D[(Function version B)]
  D --> E[PR B / commit B]
  C -. rename or move .-> F[Unresolved lineage]

  classDef process fill:#dbeafe,stroke:#2563eb;
  classDef data fill:#dcfce7,stroke:#16a34a;
  classDef conceptual fill:#fff7ed,stroke:#ea580c,stroke-dasharray:5 5;
  class A,E process;
  class B,C,D data;
  class F conceptual;
```

Lineage aktual hanya stabil untuk repository, path, dan nama yang sama. Rename/move tidak disambungkan otomatis.
