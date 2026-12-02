# 5. Relasi Data dan Rationale

```mermaid
flowchart TD
  A[(Pull Request)] --> B[(Discussion)]
  A --> C[(Commit)]
  C --> D[(Patch / hunk)]
  D --> E[(Function change)]
  B --> F[Historical rationale]
  C --> F
  E --> G[(Evidence mapping)]
  F --> G

  classDef process fill:#dbeafe,stroke:#2563eb;
  classDef data fill:#dcfce7,stroke:#16a34a;
  class F process;
  class A,B,C,D,E,G data;
```

Patch menjelaskan perubahan; discussion/commit dapat menjelaskan alasan. Hubungan PR-level tidak otomatis diterapkan pada setiap fungsi.
