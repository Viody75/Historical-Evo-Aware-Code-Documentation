# System Implementation Overview

Historical Autodocs is a Next.js application with browser UI, Node.js route handlers, deterministic TypeScript analysis, versioned filesystem snapshots, optional PostgreSQL persistence/full-text retrieval, and OpenAI structured narrative generation.

Core features are repository historical-data management, snapshot construction, function mapping/versioning/lineage, metrics and seed generation, temporal retrieval, evidence-aware summaries, evaluation support, Evolution Timeline, Function Change Explorer, rationale display, and evidence navigation. The final UI links a selected function-chronology commit to the same PR/commit/file in Evolution Timeline Code Snippet.

The stored final snapshot can be read without GitHub, PostgreSQL, or OpenAI. Those services are needed only for new acquisition, retrieval-backed regeneration, or relational queries.
