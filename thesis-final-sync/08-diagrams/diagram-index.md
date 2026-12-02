# Diagram Index

All editable sources are Mermaid files under `source/`. Processes are rendered as rectangles/sequence participants; persistent data artifacts use database/entity shapes where Mermaid supports them. Arrows indicate processing or ownership and are labelled where the relationship could be ambiguous. The diagrams intentionally omit low-level implementation detail.

| No. | Title | Purpose | Editable source | Placement |
|---:|---|---|---|---|
| 01 | Research Problem and Target Solution | Connect scattered repository history and function-level context loss to Historical Repo Context Engineering and traceable documentation. | [source/01-research-problem-solution.mmd](source/01-research-problem-solution.mmd) | Chapter I / III |
| 02 | Overall Historical Repo Context Engineering Pipeline | Show the end-to-end method. | [source/02-overall-pipeline.mmd](source/02-overall-pipeline.mmd) | Chapter III |
| 03 | Historical Data Normalization | Show how GitHub entity types become one normalized issue record. | [source/03-data-normalization.mmd](source/03-data-normalization.mmd) | Chapter III |
| 04 | Function Identification and Change Mapping | Explain mapped, unresolved, and outside-function outcomes. | [source/04-function-identification.mmd](source/04-function-identification.mmd) | Chapter III / IV |
| 05 | Historical Function Lineage | Demonstrate one logical build function across three selected PRs. | [source/05-function-lineage.mmd](source/05-function-lineage.mmd) | Chapter V |
| 06 | Historical Artifact Relationships | Clarify evidence and grouping units. | [source/06-artifact-relationships.mmd](source/06-artifact-relationships.mmd) | Chapter III |
| 07 | Deterministic Analysis | Separate local calculation from narrative generation. | [source/07-deterministic-analysis.mmd](source/07-deterministic-analysis.mmd) | Chapter III |
| 08 | Seed Construction | Show how a local change becomes the constrained LLM input. | [source/08-seed-construction.mmd](source/08-seed-construction.mmd) | Chapter III |
| 09 | PostgreSQL Context Retrieval | Show indexing, query, ranking, and temporal selection. | [source/09-postgresql-retrieval.mmd](source/09-postgresql-retrieval.mmd) | Chapter III / IV |
| 10 | LLM Context Construction | Show the bounded structured prompt pack. | [source/10-llm-context.mmd](source/10-llm-context.mmd) | Chapter III |
| 11 | Evidence Validation | Explain reference allow-listing and inference boundary. | [source/11-evidence-validation.mmd](source/11-evidence-validation.mmd) | Chapter III / V |
| 12 | Final Processed Historical Data | Show final artifact composition and consumers. | [source/12-final-data-structure.mmd](source/12-final-data-structure.mmd) | Chapter IV |
| 13 | System Architecture | Show runtime boundaries and external dependencies. | [source/13-system-architecture.mmd](source/13-system-architecture.mmd) | Chapter IV |
| 14 | 4+1 Architectural Views | Provide a simplified thesis architecture overview. | [source/14-4plus1-views.mmd](source/14-4plus1-views.mmd) | Chapter IV |
| 15 | Database Entity Relationships | Show actual PostgreSQL ownership relationships. | [source/15-database-er.mmd](source/15-database-er.mmd) | Chapter IV |
| 16 | CI/CD Integration | Show the implemented synchronous merged-PR trigger path. | [source/16-cicd-integration.mmd](source/16-cicd-integration.mmd) | Chapter IV / V |

## Component and implementation notes

### 01. Research Problem and Target Solution

Problem nodes show the evidence gap; the method node transforms it into the output artifact.

- Actual source/evidence: `README.md; app/history-viewer/types.ts`.
- Recommended placement: Chapter I / III.

### 02. Overall Historical Repo Context Engineering Pipeline

Data artifacts use database shapes; processing nodes show normalization, deterministic mapping, retrieval, generation, validation, and output.

- Actual source/evidence: `server/GitHubIngestionService.ts; server/SnapshotSummaryService.ts`.
- Recommended placement: Chapter III.

### 03. Historical Data Normalization

PR, discussions, commits, and patches converge on HistoricalIssueEntry and history.json.

- Actual source/evidence: `lib/GitHubHistoryApi.ts; app/history-viewer/types.ts`.
- Recommended placement: Chapter III.

### 04. Function Identification and Change Mapping

Unified hunks provide ranges; supported callable signatures yield versions, while ambiguity remains explicit.

- Actual source/evidence: `lib/functionGranularity.ts`.
- Recommended placement: Chapter III / IV.

### 05. Historical Function Lineage

Three PR nodes converge on fn_0v5580s and its eight observed changes/sixteen versions.

- Actual source/evidence: `function-history.json; lib/functionGranularity.ts`.
- Recommended placement: Chapter V.

### 06. Historical Artifact Relationships

PR contains discussions/commits; commits contain patches; patches map changes; rationale cites evidence rather than replacing it.

- Actual source/evidence: `app/history-viewer/types.ts; lib/evidenceValidation.ts`.
- Recommended placement: Chapter III.

### 07. Deterministic Analysis

Patch data feeds metrics and rules; size and significance combine in identity-preserving seeds.

- Actual source/evidence: `lib/issueAnalysis.ts; lib/changeSignificanceRules.ts`.
- Recommended placement: Chapter III.

### 08. Seed Construction

Commit/file/hunk and function IDs combine with classification; LLM completes prose without changing identity.

- Actual source/evidence: `lib/issueAnalysis.ts; server/SnapshotSummaryService.ts`.
- Recommended placement: Chapter III.

### 09. PostgreSQL Context Retrieval

Evidence documents are chunked into GIN-indexed rows; an OR query is ranked and separated by temporal direction.

- Actual source/evidence: `server/RagDocumentBuilder.ts; server/PostgresHistoryStore.ts`.
- Recommended placement: Chapter III / IV.

### 10. LLM Context Construction

Metrics, function seeds, human discussion, patch excerpts, and retrieval context feed Responses API JSON output.

- Actual source/evidence: `server/SnapshotSummaryService.ts`.
- Recommended placement: Chapter III.

### 11. Evidence Validation

Generated refs pass through an allow-list; invalid refs receive a real fallback marked inferred; semantic review remains human.

- Actual source/evidence: `lib/evidenceValidation.ts; server/SnapshotSummaryService.ts`.
- Recommended placement: Chapter III / V.

### 12. Final Processed Historical Data

Snapshot metadata, summaries, lineage, refs, and retrieval trace compose the UI-ready processed history.

- Actual source/evidence: `app/history-viewer/types.ts; summary/index.json`.
- Recommended placement: Chapter IV.

### 13. System Architecture

Browser calls Next.js; services access filesystem/PostgreSQL and, only for acquisition/generation, GitHub/OpenAI.

- Actual source/evidence: `app/api; server; storage`.
- Recommended placement: Chapter IV.

### 14. 4+1 Architectural Views

Scenario drives logical, process, development, and physical perspectives without exposing low-level module clutter.

- Actual source/evidence: `04-system-implementation/architecture.md`.
- Recommended placement: Chapter IV.

### 15. Database Entity Relationships

Repositories own snapshots/issues/commits; child tables preserve discussion, patches, summaries, and retrieval documents.

- Actual source/evidence: `server/PostgresHistoryStore.ts`.
- Recommended placement: Chapter IV.

### 16. CI/CD Integration

GitHub event reaches webhook, ingestion, storage and optional generation; response follows awaited processing.

- Actual source/evidence: `app/api/webhook/route.ts; server/GitHubIngestionService.ts`.
- Recommended placement: Chapter IV / V.

## Rendering status

SVG/PNG export is not included because no Mermaid renderer is installed in this workspace. This is a presentation action rather than a missing technical source; see `exported/README.md` and `RESEARCHER_ACTION_REQUIRED.md`.
