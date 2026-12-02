# Historical Autodocs — Implementation and Thesis Synchronization

This document is the primary technical context for the final research state of **Historical Autodocs**, the implementation artifact for the method **Historical Repo Context Engineering**. It describes the current source, frozen local dataset, stored generated outputs, and actual verification. It is not the thesis manuscript.

## Part A — Research Scope

### Context and dataset

The research addresses continuous documentation that preserves not only the latest code but also the relationship among implementation changes, repository discussions, and rationale. The fixed dataset is `vercel/next.js`, snapshot `vercel-next-js-2026-12-01T17-09-21-464Z`, containing exactly three selected merged PRs: [#101978](https://github.com/vercel/next.js/pull/101978), [#101540](https://github.com/vercel/next.js/pull/101540), [#100612](https://github.com/vercel/next.js/pull/100612). This export performed no GitHub acquisition or PR reselection.

The dataset contains 3 PR records, 14 commits, 59 discussion records, 87 commit-file changes, 134 function change instances, 73 function version objects, and 29 logical function lineages. The primary longitudinal case is `build` (`fn_0v5580s`) with 8 observed changes across all three PRs.

### Unit and capability boundary

PR is the context/grouping unit, commit is the revision unit, patch/hunk is implementation evidence, and **function change is the primary unit of analysis**. Discussion and commit messages are potential rationale evidence. Supported callable patterns are mapped conservatively; unresolved and outside-function states remain explicit. Cross-PR identity currently requires the same normalized repository, path, and detected function name. The selected PRs are not claimed to contain every intermediate upstream revision.

The artifact implements data normalization, snapshots, deterministic metrics/classification, function identity/version/change/lineage, PostgreSQL temporal retrieval, structured LLM narrative, evidence sanitization, documentation views, evaluation support, and event-trigger endpoints.

## Part B — Problem Analysis and Design Justification

### Demonstrated problems

One PR can alter many functions, and one function can change in many commits and PRs. PR/file-only documentation can therefore attach a plausible rationale to the wrong function or collapse repeated same-category changes. Current source reveals present structure but normally omits the sequence, alternatives, review constraints, and evidence scope that produced it.

### Requirements and selected mechanisms

| Problem | Requirement | Selected mechanism | Justification |
|---|---|---|---|
| PR/file granularity is too broad | Preserve a function change identity and local evidence | Diff hunk + supported callable signatures + stable IDs | Feasible with stored patches; conservative failure states avoid invented mappings |
| Function evolves repeatedly | Separate logical identity, revision version, and change instance | `functionId`, `versionId`, `changeId` plus ordered lineage | Prevents presentation grouping from destroying analytical units |
| Evidence and rationale are scattered | Retrieve and package relevant historical context | PostgreSQL FTS with chunks, ranking, limits, and temporal direction | Auditable and compatible with existing relational storage |
| LLM output can invent or broaden evidence | Constrain schema and sanitize refs/scope | Strict Responses schema, allow-list, fallback marked inferred | Preserves deterministic facts and exposes uncertainty |
| Developers need rapid comprehension | Link grouped function chronology to detailed timeline/code | Function Change Explorer synchronized with Evolution Timeline | One-click transition from logical history to concrete patch context |
| Documentation should follow repository events | Reuse ingestion through webhook/trigger | Synchronous route → service → snapshot → optional summary/DB | Minimal addition consistent with application architecture |

Alternatives considered in the implemented boundary include full AST/code-graph analysis, vector retrieval, and asynchronous job orchestration. They would improve language coverage, rename/move inference, semantic retrieval, or scalability, but are not required for the selected dataset and are not present. The final design chooses transparent deterministic heuristics and explicit ambiguity rather than overstating precision.

## Part C — Proposed Method

### Pipeline

The implemented acquisition mechanism requests merged PR metadata, issue/review comments, commits, and file patches, then normalizes these into `HistoricalExportPayload` and a versioned snapshot. The final experiment reuses the frozen snapshot; it does not rerun acquisition.

Cleaning preserves original stored evidence while preparing bounded context: human/bot classification, Markdown/HTML stripping for prompt text, head–tail truncation, patch excerpt caps, deduplication, and missing-value defaults. The rules and information-loss risks are enumerated in `03-context-engineering/data-cleaning-rules.csv`.

Deterministic analysis computes discussions, commits, files, code changes, additions, deletions, and hunks. Change size uses `W = 3F + 2C + H + ceil((A + D)/40)`; large is `W≥24 or F≥8 or C≥5 or H≥12`, medium is `W≥10 or F≥3 or C≥2 or H≥4`, otherwise small. This is a project engineering heuristic, not an established academic formula. Twenty fixed change-category rules provide group, significance, and reason.

Function analysis parses unified hunk ranges, detects supported callable signatures, reconstructs bounded before/after snippets, and emits mapped/unresolved/outside states. Identity-preserving seeds combine revision, file, hunk, function/change/version IDs, type/significance, refs, and snippets; the LLM cannot rename these deterministic fields.

RAG documents cover PR, discussion, commit, patch, and saved summaries. Text is chunked at 4,000 characters with 400 overlap. PostgreSQL uses a generated `tsvector`, GIN index, `websearch_to_tsquery('simple', ...)`, `ts_rank_cd(..., 32)`, a filename boost, current-issue exclusion, and bounded results. A substring scorer is the explicit fallback. Retrieval terms are bounded and temporal documents are divided into past, future, and unknown; future evidence is retrospective context, not evidence available at the original decision time.

The OpenAI Responses API generates strict structured JSON with stored final model `gpt-5-mini`. It transforms evidence into readable background, discussion, change, contrast/rationale, impact, and testing prose. Local processing remains responsible for identities, measurements, classifications, and provenance. Evidence validation checks reference existence and allow-list membership, preserves scope, removes invalid refs, and marks fallback evidence inferred. It cannot guarantee semantic support, which remains a human verification task.

The final processed data combines deterministic metrics/change/function artifacts, retrieval traces, validated generated prose, and original evidence references. Concrete stage inputs/outputs are under `03-context-engineering/examples/`.

## Part D — System Design and Implementation

Historical Autodocs uses Next.js 16.2.4, React 19.2.4, TypeScript, Tailwind CSS, snapshot filesystem storage, optional PostgreSQL, GitHub REST for acquisition, OpenAI Responses for generation, and Python `bert-score==0.3.13` for quantitative evaluation.

The +1 scenario is researcher/developer inspection or repository-triggered documentation. Logical objects are PR, discussion, commit, patch, function identity/version/change/lineage, seed, retrieved document, narrative, and evidence ref. The process view is normalize → snapshot → analyze → retrieve → generate → validate → persist → visualize. Development modules separate UI/API/domain/services/stores. Physically, browser and Next.js access snapshot/PostgreSQL, with GitHub/OpenAI required only for new processing.

Key implementation paths are `app/history-viewer/lib/functionGranularity.ts`, `issueAnalysis.ts`, `evidenceValidation.ts`, `server/GitHubIngestionService.ts`, `SnapshotSummaryService.ts`, `PostgresHistoryStore.ts`, and the two explorer/timeline components. API routes expose snapshot, summary, evaluation, repo-file, RAG, database, webhook, trigger, GitHub proxy, and extension access.

The UI provides mapped/unresolved tabs, search, one card per logical mapped function, change counts, SHA chronology with arrows, selected red/green before–after code, rationale and evidence, and unresolved grouping by file/reason. Selecting a function change selects the matching PR/commit/file in Evolution Timeline. Outside-function records are preserved in data but omitted from this explorer presentation.

Continuous documentation is implemented at the route/service level. It is synchronous and can persist a snapshot even when optional summary/database work fails. The source-controlled workflow separates build/test from the documentation trigger, and a local isolated suite verifies normal, slow, and failed documentation states without changing the successful critical-path result. GitHub-hosted delivery is not yet executed. Production limitations include no GitHub HMAC verification, no queue, and the need for shared durable snapshot storage.

## Part E — Actual Case Demonstration

The same `build` function is observed across:

- **PR #101978 — Fail next build early when NODE_ENV=development:** 5 commits, 3 human discussions, and 5 mapped `build` changes (`ab296f8b` → `fa157cd6` → `062fc1de` → `4c212148` → `148ad9a8`).
- **PR #101540 — Compute Turbopack route bundle stats in Rust:** 3 commits, 13 human discussions, and 1 mapped `build` changes (`cbc19549`).
- **PR #100612 — Remove stale .next/dev/types in next typegen and next build:** 6 commits, 6 human discussions, and 2 mapped `build` changes (`064ee683` → `0812bab3`).

Per-PR case directories provide the actual PR evidence, relevant patches, patch-side snippets, mapped changes, seeds, retrieved context, generated rationales, and processed output. They do not claim that snippets are complete checkout files. The function chronology preserves eight change IDs and sixteen version objects. The claim-evidence CSV keeps scope, IDs, URLs, explicit/inferred status, and a pending semantic review marker.

This case demonstrates knowledge unavailable from the latest source alone: observed revision order, earlier code sides, review/commit context, and why-evidence candidates. Historical Autodocs reconstructs their navigable relationship; it does not elevate generated rationale to historical fact.

## Part F — Evaluation Support

The stored quantitative evaluation uses one PR-level evidence-proxy/reference and candidate pair for each of three PRs. `RationaleEvaluationService` selects source-faithful PR, non-bot discussion, commit, and patch text through balanced round-robin; generated text is excluded from the reference. The candidate contains only discussion narratives and what-changed statements. `scripts/evaluate-rationales.py` produced actual BERTScore macro P=0.837550, R=0.805054, and F1=0.820978 with `roberta-large` revision `722cf37b1afa9454edce342e7895e588b6ff1d59`. IDF and baseline rescaling were disabled; encoder hash and runtime library versions are stored with the result.

The evidence proxy is not yet a human-validated Silver Ground Truth. RC is specified as `TP/(TP+FN)×100%`, but coverage annotations are intentionally blank. GitHub Copilot and GitKraken AI outputs and developer-study responses are absent. Templates and evidence-based tasks support later consistent collection without fabricating results.

Local software verification passed 9/9 function/evidence tests, TypeScript checking, ESLint, deterministic export assertions, JSON validation, and a Next.js production Webpack build. The isolated CI/CD suite also passed: normal and delayed documentation succeeded, controlled documentation failure was detected, and build/test remained PASS. External GitHub-hosted delivery was not executed; see `07-system-verification/cicd-evidence/SCREENSHOT.md`.

## Part G — Research Limitations

- The dataset is intentionally one repository and three selected merged PRs; generalization requires broader empirical study.
- Diff/regex detection has limited language and syntax coverage. Ranges may be hunk estimates; anonymous/nested/overloaded cases are partial; rename, move, split, and merge lineage are unsupported.
- Same path/name is a practical logical identity, not semantic equivalence proof. Parent commit SHA is not stored in function changes.
- GitHub pagination and patch availability can omit evidence; prompt and RAG bounds can remove text.
- Retrieval is lexical FTS with a heuristic fallback, not semantic vector retrieval. Temporal timestamps approximate knowledge availability.
- Strict ref validation proves identifier provenance, not claim entailment. LLM narrative can still be incomplete or misleading.
- Stored BERTScore uses an explicitly recorded encoder but still compares against an unreviewed raw-evidence proxy; it cannot establish factual correctness or rationale completeness.
- External tool comparisons, RC annotations, screenshots, participant study, rendered diagrams, and deployed CI evidence remain researcher actions.
- Webhook processing is synchronous and lacks GitHub HMAC verification, replay handling, and a queue; deployment robustness is not demonstrated.

## Part H — Artifact Index

| Relative path | Purpose | Thesis chapter |
|---|---|---|
| `01-research-context/dataset-manifest.json` | Machine-readable frozen dataset identity and counts | I, III |
| `01-research-context/historical-artifact-relationships.md` | Technical explanation grounded in source code and stored evidence | I, III |
| `01-research-context/research-context.md` | Technical explanation grounded in source code and stored evidence | I, III |
| `01-research-context/unit-of-analysis.md` | Technical explanation grounded in source code and stored evidence | I, III |
| `02-function-granularity/function-change-instances.json` | Actual function identity, version, change, or lineage data | III |
| `02-function-granularity/function-data-schema.json` | Actual function identity, version, change, or lineage data | III |
| `02-function-granularity/function-evidence-mapping.md` | Technical explanation grounded in source code and stored evidence | III |
| `02-function-granularity/function-history.json` | Actual function identity, version, change, or lineage data | III |
| `02-function-granularity/function-identification.md` | Technical explanation grounded in source code and stored evidence | III |
| `02-function-granularity/function-versioning.md` | Technical explanation grounded in source code and stored evidence | III |
| `02-function-granularity/function-versions.json` | Actual function identity, version, change, or lineage data | III |
| `02-function-granularity/historical-lineage.md` | Technical explanation grounded in source code and stored evidence | III |
| `02-function-granularity/supported-change-types.md` | Technical explanation grounded in source code and stored evidence | III |
| `03-context-engineering/change-size-classification.md` | Technical explanation grounded in source code and stored evidence | III |
| `03-context-engineering/change-type-classification.md` | Technical explanation grounded in source code and stored evidence | III |
| `03-context-engineering/data-acquisition-mechanism.md` | Technical explanation grounded in source code and stored evidence | III |
| `03-context-engineering/data-cleaning-rules.csv` | Traceable table, mapping, test record, or human annotation template | III |
| `03-context-engineering/data-normalization.md` | Technical explanation grounded in source code and stored evidence | III |
| `03-context-engineering/deterministic-analysis.md` | Technical explanation grounded in source code and stored evidence | III |
| `03-context-engineering/evidence-validation.md` | Technical explanation grounded in source code and stored evidence | III |
| `03-context-engineering/examples/actual-prompt-template.json` | Actual or explicitly labelled reconstructed pipeline example | III |
| `03-context-engineering/examples/calculated-metrics.json` | Actual or explicitly labelled reconstructed pipeline example | III |
| `03-context-engineering/examples/function-change-mapping.json` | Actual function identity, version, change, or lineage data | III |
| `03-context-engineering/examples/generated-seed.json` | Actual or explicitly labelled reconstructed pipeline example | III |
| `03-context-engineering/examples/llm-response.json` | Actual or explicitly labelled reconstructed pipeline example | III |
| `03-context-engineering/examples/normalized-historical-data.json` | Actual or explicitly labelled reconstructed pipeline example | III |
| `03-context-engineering/examples/processed-historical-data.json` | Actual or explicitly labelled reconstructed pipeline example | III |
| `03-context-engineering/examples/prompt-context.json` | Actual or explicitly labelled reconstructed pipeline example | III |
| `03-context-engineering/examples/raw-historical-data.json` | Actual or explicitly labelled reconstructed pipeline example | III |
| `03-context-engineering/examples/retrieved-context.json` | Actual or explicitly labelled reconstructed pipeline example | III |
| `03-context-engineering/llm-interaction.md` | Technical explanation grounded in source code and stored evidence | III |
| `03-context-engineering/method-overview.md` | Technical explanation grounded in source code and stored evidence | III |
| `03-context-engineering/processed-data-structure.md` | Technical explanation grounded in source code and stored evidence | III |
| `03-context-engineering/retrieval-mechanism.md` | Technical explanation grounded in source code and stored evidence | III |
| `03-context-engineering/seed-construction.md` | Technical explanation grounded in source code and stored evidence | III |
| `04-system-implementation/api-documentation.md` | Technical explanation grounded in source code and stored evidence | IV |
| `04-system-implementation/architecture.md` | Technical explanation grounded in source code and stored evidence | IV |
| `04-system-implementation/data-model.md` | Technical explanation grounded in source code and stored evidence | IV |
| `04-system-implementation/database-schema.md` | Technical explanation grounded in source code and stored evidence | IV |
| `04-system-implementation/documentation-representation.md` | Technical explanation grounded in source code and stored evidence | IV |
| `04-system-implementation/implementation-manifest.json` | Structured implementation, case, evaluation, or verification artifact | IV |
| `04-system-implementation/implementation-overview.md` | Technical explanation grounded in source code and stored evidence | IV |
| `04-system-implementation/module-responsibilities.md` | Technical explanation grounded in source code and stored evidence | IV |
| `04-system-implementation/screenshot-requirements.md` | Technical explanation grounded in source code and stored evidence | IV |
| `04-system-implementation/screenshots/README.md` | Directory-specific usage or status note | IV |
| `04-system-implementation/source-code-map.md` | Technical explanation grounded in source code and stored evidence | IV |
| `04-system-implementation/technology-stack.md` | Technical explanation grounded in source code and stored evidence | IV |
| `05-case-demonstration/claim-evidence-mapping.csv` | Traceable table, mapping, test record, or human annotation template | V |
| `05-case-demonstration/function-evolution-timeline.json` | Actual function identity, version, change, or lineage data | V |
| `05-case-demonstration/historical-knowledge-analysis.md` | Technical explanation grounded in source code and stored evidence | V |
| `05-case-demonstration/longitudinal-case-study.md` | Technical explanation grounded in source code and stored evidence | V |
| `05-case-demonstration/pr-01/after-source.txt` | Per-PR evidence, transformation, patch, or narrative artifact | V |
| `05-case-demonstration/pr-01/before-source.txt` | Per-PR evidence, transformation, patch, or narrative artifact | V |
| `05-case-demonstration/pr-01/case-description.md` | Per-PR evidence, transformation, patch, or narrative artifact | V |
| `05-case-demonstration/pr-01/case-metadata.json` | Per-PR evidence, transformation, patch, or narrative artifact | V |
| `05-case-demonstration/pr-01/generated-rationale.json` | Per-PR evidence, transformation, patch, or narrative artifact | V |
| `05-case-demonstration/pr-01/generated-seed.json` | Per-PR evidence, transformation, patch, or narrative artifact | V |
| `05-case-demonstration/pr-01/historical-evidence.json` | Per-PR evidence, transformation, patch, or narrative artifact | V |
| `05-case-demonstration/pr-01/processed-historical-data.json` | Per-PR evidence, transformation, patch, or narrative artifact | V |
| `05-case-demonstration/pr-01/relevant-changes.diff` | Per-PR evidence, transformation, patch, or narrative artifact | V |
| `05-case-demonstration/pr-02/after-source.txt` | Per-PR evidence, transformation, patch, or narrative artifact | V |
| `05-case-demonstration/pr-02/before-source.txt` | Per-PR evidence, transformation, patch, or narrative artifact | V |
| `05-case-demonstration/pr-02/case-description.md` | Per-PR evidence, transformation, patch, or narrative artifact | V |
| `05-case-demonstration/pr-02/case-metadata.json` | Per-PR evidence, transformation, patch, or narrative artifact | V |
| `05-case-demonstration/pr-02/generated-rationale.json` | Per-PR evidence, transformation, patch, or narrative artifact | V |
| `05-case-demonstration/pr-02/generated-seed.json` | Per-PR evidence, transformation, patch, or narrative artifact | V |
| `05-case-demonstration/pr-02/historical-evidence.json` | Per-PR evidence, transformation, patch, or narrative artifact | V |
| `05-case-demonstration/pr-02/processed-historical-data.json` | Per-PR evidence, transformation, patch, or narrative artifact | V |
| `05-case-demonstration/pr-02/relevant-changes.diff` | Per-PR evidence, transformation, patch, or narrative artifact | V |
| `05-case-demonstration/pr-03/after-source.txt` | Per-PR evidence, transformation, patch, or narrative artifact | V |
| `05-case-demonstration/pr-03/before-source.txt` | Per-PR evidence, transformation, patch, or narrative artifact | V |
| `05-case-demonstration/pr-03/case-description.md` | Per-PR evidence, transformation, patch, or narrative artifact | V |
| `05-case-demonstration/pr-03/case-metadata.json` | Per-PR evidence, transformation, patch, or narrative artifact | V |
| `05-case-demonstration/pr-03/generated-rationale.json` | Per-PR evidence, transformation, patch, or narrative artifact | V |
| `05-case-demonstration/pr-03/generated-seed.json` | Per-PR evidence, transformation, patch, or narrative artifact | V |
| `05-case-demonstration/pr-03/historical-evidence.json` | Per-PR evidence, transformation, patch, or narrative artifact | V |
| `05-case-demonstration/pr-03/processed-historical-data.json` | Per-PR evidence, transformation, patch, or narrative artifact | V |
| `05-case-demonstration/pr-03/relevant-changes.diff` | Per-PR evidence, transformation, patch, or narrative artifact | V |
| `05-case-demonstration/screenshots/README.md` | Directory-specific usage or status note | V |
| `06-evaluation-support/actual-evaluation-output.json` | Structured implementation, case, evaluation, or verification artifact | V |
| `06-evaluation-support/candidate-extraction-policy.json` | Structured implementation, case, evaluation, or verification artifact | V |
| `06-evaluation-support/claim-audit-template.csv` | Traceable table, mapping, test record, or human annotation template | V |
| `06-evaluation-support/developer-task-support.md` | Technical explanation grounded in source code and stored evidence | V |
| `06-evaluation-support/evaluation-configuration.json` | Structured implementation, case, evaluation, or verification artifact | V |
| `06-evaluation-support/evaluation-implementation.md` | Technical explanation grounded in source code and stored evidence | V |
| `06-evaluation-support/evaluation-reproducibility.md` | Technical explanation grounded in source code and stored evidence | V |
| `06-evaluation-support/evaluation-unit-mapping.csv` | Traceable table, mapping, test record, or human annotation template | V |
| `06-evaluation-support/generated-comparison.json` | Structured implementation, case, evaluation, or verification artifact | V |
| `06-evaluation-support/rationale-completeness-template.csv` | Traceable table, mapping, test record, or human annotation template | V |
| `06-evaluation-support/reference-answers.md` | Technical explanation grounded in source code and stored evidence | V |
| `06-evaluation-support/silver-ground-truth-description.md` | Technical explanation grounded in source code and stored evidence | V |
| `06-evaluation-support/silver-ground-truth.json` | Structured implementation, case, evaluation, or verification artifact | V |
| `07-system-verification/actual-workflow.yml` | Actual source-controlled GitHub Actions workflow copy | IV |
| `07-system-verification/cicd-evidence/SCREENSHOT.md` | Technical explanation grounded in source code and stored evidence | IV |
| `07-system-verification/cicd-evidence/execution-summary.csv` | Traceable table, mapping, test record, or human annotation template | IV |
| `07-system-verification/cicd-evidence/failed.json` | Structured implementation, case, evaluation, or verification artifact | IV |
| `07-system-verification/cicd-evidence/generated-document-normal.json` | Structured implementation, case, evaluation, or verification artifact | IV |
| `07-system-verification/cicd-evidence/generated-document-slow.json` | Structured implementation, case, evaluation, or verification artifact | IV |
| `07-system-verification/cicd-evidence/normal.json` | Structured implementation, case, evaluation, or verification artifact | IV |
| `07-system-verification/cicd-evidence/slow.json` | Structured implementation, case, evaluation, or verification artifact | IV |
| `07-system-verification/cicd-evidence/summary.json` | Structured implementation, case, evaluation, or verification artifact | IV |
| `07-system-verification/cicd-integration.md` | Technical explanation grounded in source code and stored evidence | IV |
| `07-system-verification/cicd-verification.md` | Technical explanation grounded in source code and stored evidence | IV |
| `07-system-verification/cicd-workflow.yml` | Non-deployed CI/CD reference template | IV |
| `07-system-verification/final-data-audit.json` | Structured implementation, case, evaluation, or verification artifact | IV |
| `07-system-verification/functional-requirements.md` | Technical explanation grounded in source code and stored evidence | IV |
| `07-system-verification/nonfunctional-requirements.md` | Technical explanation grounded in source code and stored evidence | IV |
| `07-system-verification/requirements-traceability-matrix.csv` | Traceable table, mapping, test record, or human annotation template | IV |
| `07-system-verification/test-cases.csv` | Traceable table, mapping, test record, or human annotation template | IV |
| `07-system-verification/test-execution.log` | Actual local verification execution record | IV |
| `07-system-verification/test-repository-configuration.yml` | Isolated test-repository configuration without secret values | IV |
| `07-system-verification/test-results.csv` | Traceable table, mapping, test record, or human annotation template | IV |
| `08-diagrams/diagram-index.md` | Technical explanation grounded in source code and stored evidence | III, IV, V |
| `08-diagrams/exported/README.md` | Directory-specific usage or status note | III, IV, V |
| `08-diagrams/source/01-research-problem-solution.mmd` | Editable Mermaid thesis diagram source | III, IV, V |
| `08-diagrams/source/02-overall-pipeline.mmd` | Editable Mermaid thesis diagram source | III, IV, V |
| `08-diagrams/source/03-data-normalization.mmd` | Editable Mermaid thesis diagram source | III, IV, V |
| `08-diagrams/source/04-function-identification.mmd` | Editable Mermaid thesis diagram source | III, IV, V |
| `08-diagrams/source/05-function-lineage.mmd` | Editable Mermaid thesis diagram source | III, IV, V |
| `08-diagrams/source/06-artifact-relationships.mmd` | Editable Mermaid thesis diagram source | III, IV, V |
| `08-diagrams/source/07-deterministic-analysis.mmd` | Editable Mermaid thesis diagram source | III, IV, V |
| `08-diagrams/source/08-seed-construction.mmd` | Editable Mermaid thesis diagram source | III, IV, V |
| `08-diagrams/source/09-postgresql-retrieval.mmd` | Editable Mermaid thesis diagram source | III, IV, V |
| `08-diagrams/source/10-llm-context.mmd` | Editable Mermaid thesis diagram source | III, IV, V |
| `08-diagrams/source/11-evidence-validation.mmd` | Editable Mermaid thesis diagram source | III, IV, V |
| `08-diagrams/source/12-final-data-structure.mmd` | Editable Mermaid thesis diagram source | III, IV, V |
| `08-diagrams/source/13-system-architecture.mmd` | Editable Mermaid thesis diagram source | III, IV, V |
| `08-diagrams/source/14-4plus1-views.mmd` | Editable Mermaid thesis diagram source | III, IV, V |
| `08-diagrams/source/15-database-er.mmd` | Editable Mermaid thesis diagram source | III, IV, V |
| `08-diagrams/source/16-cicd-integration.mmd` | Editable Mermaid thesis diagram source | III, IV, V |
| `README.md` | Bundle entry point and reproducibility command | I–VI |
| `RESEARCHER_ACTION_REQUIRED.md` | Outstanding empirical, presentation, and external verification work | III, IV, V, VI |
| `THESIS_IMPLEMENTATION_SYNC.md` | Primary final technical synchronization report | I–VI |
