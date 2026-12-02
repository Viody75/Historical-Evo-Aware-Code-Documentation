# 7. PostgreSQL Context Retrieval

```mermaid
flowchart LR
  A[(Historical documents)] --> B[Index rag_documents]
  C[Temporal query] --> D[PostgreSQL FTS]
  B --> D
  D --> E[Rank + direction]
  E --> F[(Past / future context)]

  classDef process fill:#dbeafe,stroke:#2563eb;
  classDef data fill:#dcfce7,stroke:#16a34a;
  class B,C,D,E process;
  class A,F data;
```

Dokumen future hanya untuk retrospective outcome; dokumen past dapat membantu konteks keputusan target.
