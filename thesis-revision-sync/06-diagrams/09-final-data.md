# 9. Final Processed Historical Data

```mermaid
flowchart TD
  A[(PR metadata)] --> F[(GeneratedIssueSummary)]
  B[(Function changes)] --> F
  C[(Deterministic seeds)] --> F
  D[(Validated narratives)] --> F
  E[(Retrieval trace)] --> F
  F --> G[Markdown / visualization]

  classDef process fill:#dbeafe,stroke:#2563eb;
  classDef data fill:#dcfce7,stroke:#16a34a;
  class G process;
  class A,B,C,D,E,F data;
```

Summary tingkat PR tetap menjadi bentuk final, tetapi kini memuat function instances dan seed individual untuk traceability.
