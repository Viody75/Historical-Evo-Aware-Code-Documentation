# Technology Stack

| Layer | Technology | Final version / role |
|---|---|---|
| Web framework | Next.js | 16.2.4, App Router and route handlers |
| UI | React | 19.2.4, client interaction and server rendering |
| Language | TypeScript | application and deterministic analysis |
| Styling | Tailwind CSS | utility styling via PostCSS |
| Database | PostgreSQL via `pg` | relational persistence and full-text RAG |
| Managed DB config | Neon packages | optional environment/config support |
| LLM | OpenAI Responses API | structured narrative generation; stored model `gpt-5-mini` |
| Source API | GitHub REST API | implemented acquisition mechanism |
| Evaluation | Python + bert-score | `bert-score==0.3.13` |
| Storage | Local/shared filesystem | immutable-style snapshot directories, summary, repo clone, evaluation |

No Tree-sitter or formal code graph is used in the final function detector.
