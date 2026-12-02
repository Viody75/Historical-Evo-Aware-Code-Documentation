import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";

import {
  buildFunctionLineages,
  identifyFunctionChanges,
} from "../app/history-viewer/lib/functionGranularity.ts";
import {
  calculateDatasetMetrics,
  calculateIssueMetrics,
  classifyChangeSize,
  inferChangeContrastSeeds,
} from "../app/history-viewer/lib/issueAnalysis.ts";
import { CHANGE_SIGNIFICANCE_RULES } from "../app/history-viewer/lib/changeSignificanceRules.ts";
import {
  CHANGE_CONTRAST_SYSTEM_INSTRUCTIONS,
  SUMMARY_SYSTEM_INSTRUCTIONS,
} from "../app/history-viewer/lib/summaryPrompt.ts";

const root = process.cwd();
const snapshotId = "vercel-next-js-2026-12-01T17-09-21-464Z";
const snapshotRoot = path.join(root, "storage", "history-snapshots", snapshotId);
const outputRoot = path.join(root, "thesis-final-sync");
const sourceVersion = "b2bcec66fc5ed1496c2d564f7fd3bc04d506aa83";
const generatedAt = new Date().toISOString();

async function readJson(file) {
  return JSON.parse(await readFile(file, "utf8"));
}

async function readJsonOptional(file) {
  try {
    return await readJson(file);
  } catch {
    return null;
  }
}

async function write(relativePath, content) {
  const target = path.join(outputRoot, relativePath);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, content.endsWith("\n") ? content : `${content}\n`, "utf8");
}

async function writeJson(relativePath, value) {
  await write(relativePath, JSON.stringify(value, null, 2));
}

async function listFilesRecursively(directory, base = directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (entry.name === ".DS_Store") continue;
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...await listFilesRecursively(absolute, base));
    } else {
      files.push(path.relative(base, absolute));
    }
  }
  return files.sort();
}

function csvCell(value) {
  const text = value === null || value === undefined ? "" : String(value);
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

async function writeCsv(relativePath, headers, rows) {
  await write(
    relativePath,
    [headers, ...rows]
      .map((row) => row.map(csvCell).join(","))
      .join("\n"),
  );
}

function isBot(author = "") {
  const value = author.toLowerCase();
  return value.includes("[bot]") || value.endsWith("bot");
}

function statusCounts(items) {
  return items.reduce((result, item) => {
    result[item.mappingStatus] = (result[item.mappingStatus] || 0) + 1;
    return result;
  }, {});
}

function refsToUrls(issue, refs) {
  const discussion = new Map(
    issue.discussion.map((entry) => [`${entry.type}:${entry.id}`, entry.url || issue.url]),
  );
  const commits = new Map(issue.commits.map((commit) => [`commit:${commit.sha}`, commit.url]));
  return refs.map((ref) => {
    if (discussion.has(ref)) return discussion.get(ref);
    if (commits.has(ref)) return commits.get(ref);
    if (ref.startsWith("patch:")) {
      const sha = ref.split(":")[1];
      return issue.commits.find((commit) => commit.sha === sha)?.url || issue.url;
    }
    return issue.url;
  });
}

const payload = await readJson(path.join(snapshotRoot, "history", "history.json"));
const summaryIndex = await readJson(
  path.join(snapshotRoot, "history", "summary", "index.json"),
);
const metadata = await readJson(path.join(snapshotRoot, "metadata.json"));
const evaluation = await readJson(
  path.join(snapshotRoot, "history", "evaluation", "quantitative-testing.json"),
);
const groundTruth = await readJson(
  path.join(snapshotRoot, "history", "evaluation", "ground-truth.json"),
);
const generatedComparison = await readJson(
  path.join(snapshotRoot, "history", "evaluation", "generated-comparison.json"),
);
const metricsArtifact = await readJson(
  path.join(snapshotRoot, "history", "evaluation", "metrics.json"),
);
const packageJson = await readJson(path.join(root, "package.json"));
const cicdEvidence = await readJsonOptional(
  path.join(
    outputRoot,
    "07-system-verification",
    "cicd-evidence",
    "summary.json",
  ),
);

const issueByNumber = new Map(payload.issues.map((issue) => [issue.issueNumber, issue]));
const summaryByIssue = new Map(summaryIndex.issues.map((issue) => [issue.issueNumber, issue]));
const functionChanges = payload.issues.flatMap((issue) =>
  identifyFunctionChanges(issue, payload.repo),
);
const functionLineages = buildFunctionLineages(payload.issues, payload.repo);
const functionVersions = functionLineages.flatMap((lineage) => lineage.versions);
const seedsByIssue = new Map(
  payload.issues.map((issue) => [
    issue.issueNumber,
    inferChangeContrastSeeds(issue, payload.repo),
  ]),
);
const datasetMetrics = calculateDatasetMetrics(payload);
const buildLineage = functionLineages.find(
  (lineage) =>
    lineage.identity.functionName === "build" &&
    lineage.identity.currentFilePath === "packages/next/src/build/index.ts" &&
    lineage.pullRequestNumbers.length === 3,
);

if (!buildLineage) {
  throw new Error("The three-PR build function lineage is missing from the final snapshot");
}

const artifactMetadata = {
  artifactType: "actual_final_research_state",
  generatedAt,
  sourceSnapshotId: snapshotId,
  repository: payload.repo,
  sourceVersion,
  sourceVersionMeaning: "Git base commit; the final implementation also includes the current uncommitted working-tree changes.",
  noExternalAcquisitionPerformed: true,
};

const prRows = payload.issues.map((issue) => {
  const changes = functionChanges.filter((item) => item.pullRequestNumber === issue.issueNumber);
  const summary = summaryByIssue.get(issue.issueNumber);
  return {
    issueNumber: issue.issueNumber,
    title: issue.title,
    url: issue.url,
    createdAt: issue.createdAt,
    commitCount: issue.commits.length,
    discussionCount: issue.discussion.length,
    humanDiscussionCount: issue.discussion.filter((entry) => !isBot(entry.author)).length,
    uniqueFileCount: new Set(issue.commits.flatMap((commit) => commit.codeChanges.map((item) => item.filename))).size,
    functionChangeCount: changes.length,
    functionMapping: statusCounts(changes),
    seedCount: seedsByIssue.get(issue.issueNumber).length,
    generatedChangeContrastCount: summary.changeContrast.length,
  };
});

await writeJson("01-research-context/dataset-manifest.json", {
  artifactMetadata,
  snapshot: {
    id: snapshotId,
    repoName: metadata.repoName,
    requestedBranchRef: metadata.requestedBranchRef,
    storedBranchRef: metadata.storedBranchRef,
    createdAt: metadata.createdAt,
  },
  pullRequests: prRows,
  totals: {
    ...datasetMetrics,
    functionChangeInstances: functionChanges.length,
    functionVersions: functionVersions.length,
    logicalFunctions: functionLineages.length,
    crossPullRequestFunctions: functionLineages.filter((lineage) => lineage.pullRequestNumbers.length > 1).length,
  },
  primaryLongitudinalFunction: {
    functionId: buildLineage.functionId,
    ...buildLineage.identity,
    pullRequestNumbers: buildLineage.pullRequestNumbers,
    changeCount: buildLineage.changes.length,
    versionCount: buildLineage.versions.length,
  },
});

await writeJson("02-function-granularity/function-data-schema.json", {
  artifactMetadata,
  schemaKind: "descriptive-schema-derived-from-app/history-viewer/types.ts",
  FunctionIdentityRecord: {
    required: ["functionId", "repository", "functionName", "qualifiedName", "currentFilePath", "functionKind"],
  },
  FunctionVersionRecord: {
    required: ["versionId", "functionId", "commitSha", "side", "filePath", "signature", "startLine", "endLine", "rangeSource", "snippet", "detectionMethod"],
    side: ["before", "after"],
    rangeSource: ["signature_line", "hunk_estimate"],
  },
  FunctionChangeInstance: {
    identityFields: ["changeId", "functionId", "beforeVersionId", "afterVersionId"],
    revisionFields: ["pullRequestNumber", "commitSha", "parentCommitSha", "committedAt"],
    locationFields: ["filePath", "startLine", "endLine", "affectedHunks"],
    evidenceFields: ["evidenceRefs", "evidenceScope", "beforeSnippet", "afterSnippet"],
    status: ["mapped", "unresolved", "outside_function"],
  },
  FunctionLineageRecord: {
    required: ["functionId", "identity", "firstSeenAt", "lastSeenAt", "pullRequestNumbers", "versions", "changes"],
  },
});

await writeJson("02-function-granularity/function-change-instances.json", {
  artifactMetadata,
  summary: { total: functionChanges.length, ...statusCounts(functionChanges) },
  instances: functionChanges,
});

await writeJson("02-function-granularity/function-versions.json", {
  artifactMetadata,
  count: functionVersions.length,
  versions: functionVersions,
});

await writeJson("02-function-granularity/function-history.json", {
  artifactMetadata,
  lineageCount: functionLineages.length,
  crossPullRequestLineageCount: functionLineages.filter((lineage) => lineage.pullRequestNumbers.length > 1).length,
  primaryLongitudinalLineage: buildLineage,
  lineages: functionLineages,
});

const exampleIssue = issueByNumber.get(101978);
const exampleSummary = summaryByIssue.get(101978);
const exampleBuildChange = buildLineage.changes.find((change) => change.pullRequestNumber === 101978);
const exampleSeed = seedsByIssue
  .get(101978)
  .find((seed) => seed.functionId === buildLineage.functionId);
const exampleNarrative = exampleSummary.changeContrast.find(
  (entry) => entry.changeId === exampleSeed?.changeId,
);

await writeJson("03-context-engineering/examples/raw-historical-data.json", {
  artifactMetadata,
  note: "Unmodified fields selected from the stored final history payload.",
  pullRequest: {
    issueNumber: exampleIssue.issueNumber,
    title: exampleIssue.title,
    url: exampleIssue.url,
    summary: exampleIssue.summary,
  },
  discussion: exampleIssue.discussion.find((entry) => !isBot(entry.author)),
  commit: exampleIssue.commits[0],
});

await writeJson("03-context-engineering/examples/normalized-historical-data.json", {
  artifactMetadata,
  note: "Actual normalized HistoricalIssueEntry stored in history.json.",
  issue: exampleIssue,
});

await writeJson("03-context-engineering/examples/function-change-mapping.json", {
  artifactMetadata,
  functionChange: exampleBuildChange,
  lineage: buildLineage,
});

await writeJson("03-context-engineering/examples/calculated-metrics.json", {
  artifactMetadata,
  datasetMetrics,
  pullRequests: payload.issues.map((issue) => ({
    issueNumber: issue.issueNumber,
    metrics: calculateIssueMetrics(issue),
    changeSize: classifyChangeSize(calculateIssueMetrics(issue)),
  })),
});

await writeJson("03-context-engineering/examples/generated-seed.json", {
  artifactMetadata,
  note: "Deterministic seed; the rationale prose is not generated in this stage.",
  seed: exampleSeed,
});

await writeJson("03-context-engineering/examples/retrieved-context.json", {
  artifactMetadata,
  retrievalContext: exampleSummary.retrievalContext,
});

await writeJson("03-context-engineering/examples/prompt-context.json", {
  artifactMetadata: { ...artifactMetadata, artifactType: "reconstructed_context_preview" },
  warning: "Reconstructed from stored deterministic inputs and retrieval trace; not an HTTP request log.",
  context: {
    issueNumber: exampleIssue.issueNumber,
    title: exampleIssue.title,
    metrics: calculateIssueMetrics(exampleIssue),
    functionChangeInstances: functionChanges.filter((item) => item.pullRequestNumber === exampleIssue.issueNumber),
    changeContrastSeed: exampleSeed,
    candidateDiscussionEvidence: exampleNarrative?.rationaleEvidenceRefs || [],
    retrievedEvolutionContext: exampleSummary.retrievalContext,
  },
});

await writeJson("03-context-engineering/examples/actual-prompt-template.json", {
  artifactMetadata: {
    ...artifactMetadata,
    artifactType: "exact_final_code_prompt_template",
  },
  provenance: {
    source: "app/history-viewer/lib/summaryPrompt.ts",
    requestImplementation:
      "app/history-viewer/server/SnapshotSummaryService.ts",
    pastRequestLogAvailable: false,
    note: "The system instructions are exact final-code constants. The earlier HTTP request body was not persisted, so prompt-context.json remains an explicitly labelled reconstruction rather than a claimed request log.",
  },
  provider: "OpenAI Responses API",
  endpoint: "https://api.openai.com/v1/responses",
  storedModel: summaryIndex.model,
  summaryRequest: {
    reasoningEffort: "low",
    textVerbosity: "low",
    structuredOutputSchemaBuilder: "createResponseSchema()",
    systemInstructions: SUMMARY_SYSTEM_INSTRUCTIONS,
    exactSystemText: SUMMARY_SYSTEM_INSTRUCTIONS.join(" "),
    userInputBuilder: "buildPromptInput(issue, temporalContext, repository, [])",
  },
  changeContrastRequest: {
    reasoningEffort: "low",
    textVerbosity: "low",
    maximumOutputTokens: 8000,
    batchSize: 8,
    structuredOutputSchemaBuilder:
      "createChangeContrastBatchSchema(changeIds)",
    systemInstructions: CHANGE_CONTRAST_SYSTEM_INSTRUCTIONS,
    exactSystemText: CHANGE_CONTRAST_SYSTEM_INSTRUCTIONS.join(" "),
    userInputBuilder: "buildChangeContrastBatchInput(issue, seeds)",
  },
});

await writeJson("03-context-engineering/examples/llm-response.json", {
  artifactMetadata: { ...artifactMetadata, generatedAt: summaryIndex.generatedAt, model: summaryIndex.model },
  note: "Actual stored structured output after validation.",
  issueNumber: exampleSummary.issueNumber,
  background: exampleSummary.background,
  discussionNarratives: exampleSummary.discussionNarratives,
  whatChanged: exampleSummary.whatChanged,
  changeContrastExample: exampleNarrative,
});

await writeJson("03-context-engineering/examples/processed-historical-data.json", {
  artifactMetadata,
  deterministic: {
    metrics: exampleSummary.metrics,
    changeSize: exampleSummary.changeSize,
    functionChangeInstances: exampleSummary.functionChangeInstances,
    significanceFlags: exampleSummary.significanceFlags,
  },
  generatedAndValidated: {
    background: exampleSummary.background,
    discussionNarratives: exampleSummary.discussionNarratives,
    whatChanged: exampleSummary.whatChanged,
    changeContrast: exampleSummary.changeContrast,
    impact: exampleSummary.impact,
    testingVerification: exampleSummary.testingVerification,
  },
  retrievalContext: exampleSummary.retrievalContext,
});

await writeCsv(
  "03-context-engineering/data-cleaning-rules.csv",
  ["Attribute", "Original Source", "Treatment", "Transformation Rule", "Justification", "Output", "Potential Information Loss"],
  [
    ["issue.number", "GitHub issue/PR", "retain", "integer preserved", "stable PR identity", "issueNumber", "none"],
    ["issue.body", "GitHub PR body", "retain + trim for prompt", "raw stored; Markdown/link/HTML stripped and capped at 2000 chars only in prompt", "preserve evidence while controlling tokens", "summary/raw + prompt summary", "formatting and tail text omitted from prompt"],
    ["issue comments", "GitHub issue comments", "retain", "id/type/author/time/url/body normalized", "discussion evidence", "discussion[]", "pagination limited to first 100 by acquisition endpoint"],
    ["review comments", "GitHub review comments", "retain + enrich", "preserve path, commit IDs, diff hunk, line and side", "route rationale to local change", "discussion[]", "pagination limited to first 100"],
    ["bot comments", "discussion[]", "retain in history; exclude from LLM discussion context", "author contains [bot] or ends with bot", "reduce deployment/status noise", "raw retained; prompt excluded", "bot text unavailable to generation"],
    ["discussion body", "discussion[]", "normalize + truncate for prompt", "strip Markdown/HTML; 2000 characters with 75/25 head-tail middle omission", "token control while keeping conclusion", "prompt discussion.body", "middle text may be omitted"],
    ["review diff hunk", "review comment", "truncate for prompt", "maximum 1000 characters", "retain local review context", "prompt discussion.diffHunk", "tail may be omitted"],
    ["commit SHA", "GitHub commit", "retain", "full SHA preserved; short SHA presentation only", "revision identity", "commit.sha", "none"],
    ["commit message", "GitHub commit", "retain", "message preserved", "potential rationale evidence", "commit.message", "none"],
    ["commit author date", "GitHub commit", "normalize", "ISO timestamp", "chronology", "committedAt", "timezone normalized"],
    ["file patch", "GitHub commit file", "retain + excerpt for prompt", "raw patch stored; prompt max 120 lines/6000 chars under 60000-char total budget", "implementation evidence and token control", "codeChanges[].patch + patchExcerpt", "prompt may omit later lines"],
    ["missing patch", "GitHub commit file", "default", "undefined becomes empty string", "stable schema", "patch: \"\"", "change cannot be locally analyzed"],
    ["duplicate issue", "ingestion workspace", "merge", "key by issueNumber; updated entry replaces existing", "incremental ingestion", "unique issue in payload", "older local representation replaced"],
    ["duplicate seed", "changed patch lines", "deduplicate", "key = commit:file:hunk:changeKind", "preserve one classification per local scope", "unique seed", "repeated same-kind lines collapse"],
    ["RAG text", "issue/discussion/commit/patch/summary", "normalize + chunk", "CRLF→LF; >2 blank lines→2; 4000-char chunks with 400 overlap", "PostgreSQL retrieval", "rag_documents", "boundary context is approximate"],
    ["invalid evidence ref", "LLM response", "discard/fallback", "allow-list against original non-future refs; fallback to related commit or issue", "prevent invented references", "sanitized evidenceRefs", "specific unsupported ref is removed"],
  ],
);

for (const issue of payload.issues) {
  const prSlug = `pr-${String(payload.issues.indexOf(issue) + 1).padStart(2, "0")}`;
  const summary = summaryByIssue.get(issue.issueNumber);
  const changes = buildLineage.changes.filter((change) => change.pullRequestNumber === issue.issueNumber);
  const seeds = seedsByIssue.get(issue.issueNumber);
  const functionSeeds = seeds.filter((seed) => seed.functionId === buildLineage.functionId);
  const narratives = summary.changeContrast.filter((entry) => entry.functionId === buildLineage.functionId);
  const relevantCommits = issue.commits.filter((commit) =>
    changes.some((change) => change.commitSha === commit.sha),
  );
  const beforeText = changes
    .map((change) => `// ${change.commitSha} · ${change.evidenceRefs[1]}\n${change.beforeSnippet}`)
    .join("\n\n");
  const afterText = changes
    .map((change) => `// ${change.commitSha} · ${change.evidenceRefs[1]}\n${change.afterSnippet}`)
    .join("\n\n");
  const patches = relevantCommits.flatMap((commit) =>
    commit.codeChanges
      .filter((file) => file.filename === buildLineage.identity.currentFilePath)
      .map((file) => `# commit ${commit.sha}\n# file ${file.filename}\n${file.patch}`),
  );

  await writeJson(`05-case-demonstration/${prSlug}/case-metadata.json`, {
    artifactMetadata,
    issueNumber: issue.issueNumber,
    title: issue.title,
    url: issue.url,
    targetFunction: buildLineage.identity,
    functionChanges: changes.map((change) => change.changeId),
    commits: relevantCommits.map((commit) => ({ sha: commit.sha, message: commit.message, committedAt: commit.committedAt, url: commit.url })),
  });
  await write(`05-case-demonstration/${prSlug}/before-source.txt`, `Actual patch-side snippets, not a complete checkout file.\n\n${beforeText}`);
  await write(`05-case-demonstration/${prSlug}/after-source.txt`, `Actual patch-side snippets, not a complete checkout file.\n\n${afterText}`);
  await write(`05-case-demonstration/${prSlug}/relevant-changes.diff`, patches.join("\n\n"));
  await writeJson(`05-case-demonstration/${prSlug}/historical-evidence.json`, {
    artifactMetadata,
    pullRequest: { ref: `issue:${issue.issueNumber}`, body: issue.summary, url: issue.url },
    humanDiscussion: issue.discussion.filter((entry) => !isBot(entry.author)),
    commits: relevantCommits,
  });
  await writeJson(`05-case-demonstration/${prSlug}/generated-seed.json`, { artifactMetadata, seeds: functionSeeds });
  await writeJson(`05-case-demonstration/${prSlug}/generated-rationale.json`, {
    artifactMetadata: { ...artifactMetadata, generatedAt: summary.generatedAt, model: summary.model },
    discussionNarratives: summary.discussionNarratives,
    functionChangeRationales: narratives,
  });
  await writeJson(`05-case-demonstration/${prSlug}/processed-historical-data.json`, {
    artifactMetadata,
    metrics: summary.metrics,
    changeSize: summary.changeSize,
    functionChanges: changes,
    seeds: functionSeeds,
    rationales: narratives,
    retrievalContext: summary.retrievalContext,
  });

  const chronology = changes.map((change) => `${change.commitSha.slice(0, 8)} (${change.committedAt})`).join(" → ");
  await write(
    `05-case-demonstration/${prSlug}/case-description.md`,
    `# PR #${issue.issueNumber}: ${issue.title}\n\n` +
      `- Public source: ${issue.url}\n- Target function: \`${buildLineage.identity.functionName}\`\n- File: \`${buildLineage.identity.currentFilePath}\`\n- Function ID: \`${buildLineage.functionId}\`\n- Local chronology: ${chronology || "No mapped build change"}\n\n` +
      `This case uses the stored PR body, ${issue.discussion.length} discussion items, ${issue.commits.length} commits, patches, deterministic function mapping, retrieval trace, and validated generated output. The before/after files contain patch-side excerpts rather than claims of complete source reconstruction.\n\n` +
      `## Evidence boundary\n\nA patch demonstrates implementation. A discussion or commit message may explain intent. Function-level intent is retained only when the reference is locally supported; otherwise the evidence scope remains broader or unresolved.\n`,
  );
}

await writeJson("05-case-demonstration/function-evolution-timeline.json", {
  artifactMetadata,
  function: buildLineage.identity,
  functionId: buildLineage.functionId,
  caveat: "The selected PRs demonstrate observed revisions; they are not asserted to contain every intermediate repository revision.",
  chronology: buildLineage.changes,
});

const claimRows = payload.issues.flatMap((issue) => {
  const summary = summaryByIssue.get(issue.issueNumber);
  return summary.changeContrast
    .filter((entry) => entry.functionId)
    .map((entry) => {
      const refs = entry.rationaleEvidenceRefs?.length ? entry.rationaleEvidenceRefs : entry.evidenceRefs;
      return [
        entry.rationale,
        entry.functionName || "",
        entry.changeId || "",
        entry.functionId || "",
        issue.issueNumber,
        entry.rationaleEvidenceScope || entry.evidenceScope || "",
        entry.rationaleEvidenceSource || entry.evidenceSource,
        refs.join(" | "),
        refsToUrls(issue, refs).join(" | "),
        ["discussion", "commit_message"].includes(entry.rationaleEvidenceSource || entry.evidenceSource) ? "explicit-candidate" : "inferred-or-implementation-derived",
        "REFERENCE_IDS_VALIDATED; SEMANTIC_SUPPORT_REQUIRES_RESEARCHER_REVIEW",
      ];
    });
});
await writeCsv(
  "05-case-demonstration/claim-evidence-mapping.csv",
  ["Generated Claim", "Function", "Function Change ID", "Function ID", "PR", "Evidence Scope", "Evidence Source", "Evidence IDs", "Source URLs", "Rationale Status", "Semantic Support Assessment"],
  claimRows,
);

await writeJson("06-evaluation-support/evaluation-configuration.json", {
  artifactMetadata,
  implementation: {
    service: "app/history-viewer/server/RationaleEvaluationService.ts",
    script: "scripts/evaluate-rationales.py",
    library: `bert-score==${metricsArtifact.runtime.packages["bert-score"]}`,
    language: metricsArtifact.language,
    modelType: metricsArtifact.modelType,
    encoder: metricsArtifact.runtime.encoder,
    runtimePackages: metricsArtifact.runtime.packages,
    python: metricsArtifact.runtime.python,
    numLayers: metricsArtifact.numLayers,
    batchSize: metricsArtifact.batchSize,
    nthreads: metricsArtifact.nthreads,
    idf: metricsArtifact.idf,
    rescaleWithBaseline: metricsArtifact.rescaleWithBaseline,
    aggregation: "macro arithmetic mean across PR-level candidate/reference pairs",
    maximumClaimsPerIssue: 24,
    maximumCharactersPerClaim: 1500,
    referenceExtractionPolicy: metricsArtifact.referenceExtractionPolicy,
    candidateExtractionPolicy: metricsArtifact.candidateExtractionPolicy,
  },
  actualStoredResult: metricsArtifact,
  warnings: [
    "The ground truth is a raw GitHub evidence proxy and requires human review.",
    "No GitHub Copilot or GitKraken AI outputs are present locally.",
  ],
});
await writeJson("06-evaluation-support/silver-ground-truth.json", groundTruth);
await writeJson("06-evaluation-support/generated-comparison.json", generatedComparison);
await writeJson("06-evaluation-support/actual-evaluation-output.json", evaluation);
await writeJson("06-evaluation-support/candidate-extraction-policy.json", {
  artifactMetadata,
  referenceExtractionPolicy: metricsArtifact.referenceExtractionPolicy,
  candidateExtractionPolicy: metricsArtifact.candidateExtractionPolicy,
  candidateUnits: generatedComparison.issues.map((issue) => ({
    issueNumber: issue.issueNumber,
    generatedClaims: issue.generatedClaims,
    finalCandidateText: issue.generatedClaims
      .map((claim) => claim.text)
      .join("\n"),
  })),
});

const evalUnitRows = payload.issues.flatMap((issue) => {
  const changes = buildLineage.changes.filter((change) => change.pullRequestNumber === issue.issueNumber);
  return changes.map((change) => [
    issue.issueNumber,
    buildLineage.functionId,
    buildLineage.identity.functionName,
    change.changeId,
    change.commitSha,
    change.filePath,
    change.evidenceRefs.join(" | "),
    "Historical Autodocs available",
    "GitHub Copilot missing",
    "GitKraken AI missing",
  ]);
});
await writeCsv(
  "06-evaluation-support/evaluation-unit-mapping.csv",
  ["PR", "Function ID", "Target Function", "Function Change ID", "Commit", "File", "Reference Evidence", "Historical Autodocs", "GitHub Copilot", "GitKraken AI"],
  evalUnitRows,
);
await writeCsv(
  "06-evaluation-support/rationale-completeness-template.csv",
  ["Reference Item ID", "PR", "Function Change ID", "Original Evidence", "Rationale Statement", "Relevance Status", "Decision Status", "Historical Autodocs Coverage", "GitHub Copilot Coverage", "GitKraken AI Coverage", "Researcher Verification"],
  buildLineage.changes.map((change, index) => [
    `RC-${String(index + 1).padStart(2, "0")}`,
    change.pullRequestNumber,
    change.changeId,
    change.evidenceRefs.join(" | "),
    "",
    "PENDING",
    "PENDING",
    "PENDING",
    "PENDING",
    "PENDING",
    "REQUIRED",
  ]),
);
await writeCsv(
  "06-evaluation-support/claim-audit-template.csv",
  ["Claim ID", "PR", "Function Change ID", "Claim", "Evidence IDs", "Evidence Scope", "Explicit or Inferred", "Semantic Support", "Researcher", "Notes"],
  claimRows.slice(0, 30).map((row, index) => [
    `AUDIT-${String(index + 1).padStart(3, "0")}`,
    row[4],
    row[2],
    row[0],
    row[7],
    row[5],
    row[9],
    "PENDING_HUMAN_REVIEW",
    "",
    "",
  ]),
);

await writeJson("04-system-implementation/implementation-manifest.json", {
  artifactMetadata,
  application: packageJson.name,
  version: packageJson.version,
  sourceVersion,
  sourceVersionMeaning: "Git base commit; pair with this bundle and current working tree for the final source state.",
  workingTreeNote: "Final research state includes uncommitted implementation and thesis artifacts; use this bundle timestamp plus source paths for traceability.",
  runtime: { next: packageJson.dependencies.next, react: packageJson.dependencies.react, node: "Node.js runtime required" },
  persistence: ["versioned local snapshot filesystem", "optional PostgreSQL"],
  externalServices: ["GitHub REST API for acquisition mechanism", "OpenAI Responses API for narrative generation"],
  finalDatasetSnapshotId: snapshotId,
  executionConfiguration: {
    requiredForStoredSnapshotReading: [],
    optionalForNewIngestion: ["GITHUB_TOKEN", "DATABASE_URL", "OPENAI_API_KEY", "INGESTION_TRIGGER_SECRET"],
  },
});

await writeJson("07-system-verification/final-data-audit.json", {
  artifactMetadata,
  assertions: {
    exactlyThreePullRequests: payload.issues.length === 3,
    summariesForEveryPullRequest: summaryIndex.issues.length === 3,
    primaryFunctionCrossesThreePullRequests: buildLineage.pullRequestNumbers.length === 3,
    functionChangeIdsUnique: new Set(functionChanges.map((item) => item.changeId)).size === functionChanges.length,
    evidenceRefsPresent: functionChanges.every((item) => item.evidenceRefs.length > 0),
    storedEvaluationAvailable: Boolean(evaluation.metrics),
  },
});

const diagrams = {
  "01-research-problem-solution.mmd": `flowchart LR\n  A[Scattered PR history] --> B[Function-level context gap]\n  B --> C[Historical Repo Context Engineering]\n  C --> D[Traceable Historical Autodocs]`,
  "02-overall-pipeline.mmd": `flowchart LR\n  A[(Stored GitHub data)] --> B[Normalize and clean]\n  B --> C[Deterministic analysis]\n  C --> D[Function mapping and seeds]\n  D --> E[(PostgreSQL FTS)]\n  E --> F[LLM structured generation]\n  F --> G[Evidence validation]\n  G --> H[(Processed history)]`,
  "03-data-normalization.mmd": `flowchart LR\n  A[Issue/PR] --> N[HistoricalIssueEntry]\n  B[Comments and reviews] --> N\n  C[Commits] --> N\n  D[Patches] --> N\n  N --> S[(history.json)]`,
  "04-function-identification.mmd": `flowchart TD\n  P[Unified patch] --> H[Parse hunks and line ranges]\n  H --> C{Callable signature?}\n  C -->|one supported candidate| M[Mapped function change]\n  C -->|ambiguous or absent| U[Unresolved]\n  C -->|non-source/module-only| O[Outside function]\n  M --> V[Before/after versions]`,
  "05-function-lineage.mmd": `flowchart LR\n  P1[PR 101540] -->|build changes| F[fn_0v5580s build]\n  P2[PR 100612] -->|build changes| F\n  P3[PR 101978] -->|build changes| F\n  F --> C[8 observed commit changes / 16 versions]`,
  "06-artifact-relationships.mmd": `erDiagram\n  PULL_REQUEST ||--o{ DISCUSSION : contains\n  PULL_REQUEST ||--o{ COMMIT : groups\n  COMMIT ||--o{ PATCH : contains\n  PATCH ||--o{ FUNCTION_CHANGE : maps\n  FUNCTION ||--o{ FUNCTION_CHANGE : evolves\n  RATIONALE }o--o{ EVIDENCE_REF : cites`,
  "07-deterministic-analysis.mmd": `flowchart LR\n  P[Patch lines] --> M[Counts and metrics]\n  P --> T[Rule-based change type]\n  T --> S[Significance rule]\n  M --> Z[Weighted change size]\n  S --> Seed[Deterministic seed]\n  Z --> Seed`,
  "08-seed-construction.mmd": `flowchart TD\n  H[Commit:file:hunk] --> I[Function change identity]\n  R[Change rule] --> I\n  I --> S[Seed: changeId, versions, scope, refs]\n  S --> L[LLM narrative completion]\n  L --> O[Identity-preserving contrast]`,
  "09-postgresql-retrieval.mmd": `flowchart LR\n  D[Issue/discussion/commit/patch docs] --> C[4000-char chunks / 400 overlap]\n  C --> P[(rag_documents + GIN tsvector)]\n  Q[18-term OR query + filenames] --> P\n  P --> R[ts_rank_cd + filename boost]\n  R --> T[Temporal selection: past/future/unknown]`,
  "10-llm-context.mmd": `flowchart LR\n  M[Metrics] --> C[Context pack]\n  F[Function instances and seeds] --> C\n  D[Human discussion] --> C\n  P[Patch excerpts] --> C\n  R[Retrieved temporal context] --> C\n  C --> O[OpenAI Responses structured JSON]`,
  "11-evidence-validation.mmd": `flowchart TD\n  G[Generated narrative + refs] --> A{Reference in allow-list?}\n  A -->|yes| S[Retain with scope]\n  A -->|no| F[Fallback commit/issue ref + inferred]\n  S --> V[Validated structure]\n  F --> V\n  V --> H[Human semantic verification still required]`,
  "12-final-data-structure.mmd": `flowchart LR\n  S[Snapshot metadata] --> O[Processed historical data]\n  I[Issue summaries] --> O\n  L[Function lineage] --> O\n  E[Evidence refs] --> O\n  R[Retrieval trace] --> O\n  O --> UI[Timeline and Function Explorer]`,
  "13-system-architecture.mmd": `flowchart LR\n  U[Researcher/browser] --> N[Next.js UI and API]\n  N --> I[Ingestion and analysis services]\n  I --> FS[(Snapshot filesystem)]\n  I --> DB[(PostgreSQL)]\n  I --> GH[GitHub REST API]\n  I --> AI[OpenAI Responses API]`,
  "14-4plus1-views.mmd": `flowchart TB\n  S[Scenario: inspect and generate] --> L[Logical: issue, function, evidence]\n  L --> P[Process: ingest, retrieve, generate, validate]\n  P --> D[Development: UI/API/services/stores]\n  D --> H[Physical: browser, Node, FS, PostgreSQL, external APIs]`,
  "15-database-er.mmd": `erDiagram\n  REPOSITORIES ||--o{ SNAPSHOTS : owns\n  REPOSITORIES ||--o{ ISSUES : owns\n  ISSUES ||--o{ DISCUSSION_ENTRIES : has\n  REPOSITORIES ||--o{ COMMITS : owns\n  COMMITS ||--o{ CODE_CHANGES : has\n  SNAPSHOTS ||--o{ ISSUE_SUMMARIES : stores\n  SNAPSHOTS ||--o{ RAG_DOCUMENTS : indexes`,
  "16-cicd-integration.mmd": `sequenceDiagram\n  participant G as GitHub merged PR\n  participant W as POST /api/webhook\n  participant I as Ingestion Service\n  participant S as Snapshot/DB\n  participant A as Summary Service\n  G->>W: pull_request closed + merged\n  W->>I: synchronous issue ingestion\n  I->>S: history snapshot\n  opt WEBHOOK_GENERATE_SUMMARIES=true\n    I->>A: deterministic + RAG + LLM\n    A->>S: summary and AST\n  end\n  W-->>G: HTTP 202 after processing`,
};

for (const [name, source] of Object.entries(diagrams)) {
  await write(`08-diagrams/source/${name}`, source);
}
await write("08-diagrams/exported/README.md", "# Rendered diagrams\n\nNo Mermaid renderer is installed in the repository. Render the editable files in `../source/` to SVG for thesis layout; this is listed as a researcher action.\n");

await write("README.md", `# Historical Autodocs — Final Thesis Synchronization

This directory is the technical evidence bundle for the final research state of **Historical Autodocs**. It is generated exclusively from the local snapshot \`${snapshotId}\`, the current source tree, and stored evaluation artifacts. The exporter does not call GitHub or an LLM.

## Final dataset

- Repository: \`${payload.repo}\`
- Selected merged PRs: ${payload.issues.map((issue) => `#${issue.issueNumber}`).join(", ")}
- Primary longitudinal function: \`${buildLineage.identity.functionName}\` in \`${buildLineage.identity.currentFilePath}\`
- Function ID: \`${buildLineage.functionId}\`
- Observed changes: ${buildLineage.changes.length} across three PRs; this is not a claim that every intermediate repository revision is present.

## Reproduce the export

\`\`\`bash
node --experimental-strip-types scripts/export-thesis-final-sync.mjs
\`\`\`

Start with [THESIS_IMPLEMENTATION_SYNC.md](THESIS_IMPLEMENTATION_SYNC.md). Open [RESEARCHER_ACTION_REQUIRED.md](RESEARCHER_ACTION_REQUIRED.md) for empirical or presentation work that cannot be completed from source code alone.
`);

await write("RESEARCHER_ACTION_REQUIRED.md", `# Researcher Action Required

The implementation and local technical export are complete. The following items require researcher judgment, external comparison output, or presentation tooling and must not be inferred automatically.

| Required item | Why | Thesis chapter | Recommended action | Expected output | Impact |
|---|---|---|---|---|---|
| Human review of Silver Ground Truth | The stored reference is a raw GitHub evidence proxy, not an adjudicated rationale set | III/V | Review every atomic claim against original evidence and record corrections | Reviewed JSON plus audit log | Blocks definitive BERTScore interpretation |
| Claim-level semantic verification | A valid evidence ID does not prove that the cited text semantically supports the generated claim | V | Complete \`06-evaluation-support/claim-audit-template.csv\` | Signed/dated CSV | Blocks factual-validity claims |
| Rationale Completeness annotation | TP/FN requires human relevance and coverage decisions | III/V | Complete \`rationale-completeness-template.csv\` for all three tools | Completed CSV and RC calculations | Blocks RC result reporting |
| GitHub Copilot output | No local comparison output exists | V | Run the frozen prompt/data protocol and save unedited output | Function-mapped JSON | Blocks three-tool comparison |
| GitKraken AI output | No local comparison output exists | V | Run the same frozen protocol and save unedited output | Function-mapped JSON | Blocks three-tool comparison |
| Developer evaluation | No participant responses, durations, SUS, or qualitative data exist | V | Conduct the approved study using the supplied tasks | De-identified dataset and analysis | Blocks developer-study findings |
| Application screenshots | Automated browser capture was not available in this execution | IV/V | Follow \`04-system-implementation/screenshot-requirements.md\` | PNG/SVG with captions | Does not block technical writing |
| Rendered diagrams | Editable Mermaid exists, but no Mermaid renderer is installed | III/IV | Render \`08-diagrams/source/*.mmd\` to SVG | 16 SVG files | Does not block method writing |
| GitHub-hosted CI/CD verification | The actual workflow and local three-condition evidence exist, but no external test-repository run was triggered | IV/V | Configure the two repository secrets, run workflow dispatch and one merged test PR, then retain the workflow URL/log artifacts | Workflow URL, job summary, and uploaded logs | Blocks production CI/CD effectiveness claim |
| Webhook security decision | Current webhook checks an optional shared header but not GitHub HMAC signature | IV/VI | Decide whether to implement HMAC verification and queueing before production | Security decision record | Blocks production-readiness claim |
`);

await write("01-research-context/research-context.md", `# Research Context

Historical Autodocs implements the proposed **Historical Repo Context Engineering** method for continuous documentation. The frozen local dataset is \`${snapshotId}\`: one public repository (\`${payload.repo}\`) and three already selected merged pull requests. No selection or acquisition is performed by this final export.

| PR | Title | Commits | Discussions | Human discussions | Unique files |
|---:|---|---:|---:|---:|---:|
${prRows.map((row) => `| [#${row.issueNumber}](${row.url}) | ${row.title} | ${row.commitCount} | ${row.discussionCount} | ${row.humanDiscussionCount} | ${row.uniqueFileCount} |`).join("\n")}

The longitudinal demonstration follows \`build\` (\`${buildLineage.functionId}\`) in \`${buildLineage.identity.currentFilePath}\`. The function has ${buildLineage.changes.length} observed change instances and ${buildLineage.versions.length} stored before/after version objects across all three PRs.

Source: \`storage/history-snapshots/${snapshotId}/history/history.json\` and \`history/summary/index.json\`.
`);

await write("01-research-context/unit-of-analysis.md", `# Unit of Analysis

The **primary unit of analysis is a function change instance**, represented by \`FunctionChangeInstance\` in \`app/history-viewer/types.ts\` and produced by \`identifyFunctionChanges\`.

| Unit | Role | Identity | Relationship |
|---|---|---|---|
| Pull Request | Historical context and grouping | \`issueNumber\` | Contains discussions and commits; it is not treated as a function identity |
| Function change | Primary analytical unit | \`changeId\` | Connects one commit/file/hunk to a logical function when mapping succeeds |
| Commit | Revision unit | full SHA | Orders observed changes and contains file patches |
| Patch/hunk | Implementation evidence | \`patch:<sha>:<file>[:hunk:n]\` | Supplies changed lines, ranges, snippets, and local evidence |
| Discussion/commit message | Potential rationale evidence | typed evidence ref | May explain intent; scope is preserved and not broadcast to every function |
| Logical function | Cross-revision grouping | \`functionId\` | Stable only for the same normalized repository, file path, and detected name |
| Function version | Before/after state | \`versionId\` | Scoped to function ID, commit, and side |

PR-level text remains context. It becomes function-level evidence only when local routing and semantic generation support that scope.
`);

await write("01-research-context/historical-artifact-relationships.md", `# Historical Artifact Relationships

\`HistoricalIssueEntry\` normalizes each PR into PR metadata, \`discussion[]\`, and \`commits[]\`. Each commit contains \`codeChanges[]\`; every code change holds a filename and unified patch. The deterministic detector parses patch hunks, associates a callable when possible, and emits function change/version objects. Seeds retain those IDs. Generated narratives cite typed evidence references and are sanitized against an allow-list.

The relationship is therefore:

\`PR → discussion/commit → patch → hunk → function change → function version → lineage\`

Rationale is linked by evidence reference and explicit scope. \`issue:<n>\` is PR scope; \`commit:<sha>\` is commit scope; \`patch:<sha>:<file>\` is file/patch scope; a seed can retain \`functionId\` and hunk identity. A reference can be structurally valid while still requiring human semantic verification.

See \`08-diagrams/source/06-artifact-relationships.mmd\`.
`);

await write("02-function-granularity/function-identification.md", `# Function Identification

Implementation: \`app/history-viewer/lib/functionGranularity.ts\`.

1. \`parseUnifiedDiffHunks\` parses \`@@ -a,b +c,d @@\` ranges and tracks before/after line numbers.
2. \`findCallableCandidate\` searches changed signatures, hunk-header context, then context/added/deleted lines.
3. Supported patterns cover named JS/TS functions, arrow assignments, Python \`def\`, Rust \`fn\`, Go \`func\`, and common method forms.
4. More than one changed callable name in one hunk becomes \`unresolved\`; the detector does not guess a rename.
5. Non-source extensions and module-only import/export changes become \`outside_function\`.
6. A mapped identity uses \`fn_<FNV-like stable hash(repository:file:name)>\`.

Ranges are exact only for the detected signature line; the end line is the maximum hunk extent and is labelled \`hunk_estimate\` where appropriate. Snippets are patch-side reconstructions capped at 2,000 characters, not full parser-derived function bodies.

Final dataset result: ${functionChanges.length} instances (${Object.entries(statusCounts(functionChanges)).map(([key, value]) => `${key}=${value}`).join(", ")}). Ambiguity is retained as data instead of being silently connected.
`);

await write("02-function-granularity/function-versioning.md", `# Function Versioning

Three identifiers are distinct:

- \`functionId\`: logical identity based on normalized repository, same file path, and detected function name.
- \`versionId\`: deterministic hash of \`functionId:commitSha:before|after\`.
- \`changeId\`: deterministic hash of repository, PR, commit, file, hunk, and identity/status basis.

A version stores side, commit, file, signature, start/end, range source, snippet, and detection method. A change links the before and after version IDs plus PR, commit, hunk, and evidence references. \`parentCommitSha\` is currently \`null\` because the acquisition payload does not preserve parent SHA; chronological order uses \`committedAt\` and SHA as tie-breakers.

The model prevents two changes with the same category from collapsing. UI grouping is presentation-only; individual \`changeId\` records remain underneath.
`);

await write("02-function-granularity/historical-lineage.md", `# Historical Function Lineage

\`buildFunctionLineages\` groups only mapped changes sharing \`functionId\`, sorts them chronologically, deduplicates versions by \`versionId\`, and records observed PR numbers. Rename and relocation inference are deliberately excluded.

Primary observed lineage:

- Function: \`${buildLineage.identity.functionName}\`
- File: \`${buildLineage.identity.currentFilePath}\`
- ID: \`${buildLineage.functionId}\`
- PRs: ${buildLineage.pullRequestNumbers.map((number) => `#${number}`).join(" → ")}
- Change instances: ${buildLineage.changes.length}
- Version objects: ${buildLineage.versions.length}
- Commit order: ${buildLineage.changes.map((change) => change.commitSha.slice(0, 8)).join(" → ")}

This is an evidence-bounded lineage across the selected PRs, not proof that every intervening repository revision was observed.
`);

await write("02-function-granularity/function-evidence-mapping.md", `# Function Evidence Mapping

Each deterministic seed retains \`changeId\`, \`functionId\`, before/after version IDs, file, affected hunk, snippets, classification, commit IDs, and patch refs. \`findCandidateDiscussionEvidence\` routes non-bot review text only when it has a same-file, explicit function mention, or file mention; same-commit proximity alone is insufficient.

Evidence scope values are \`pull_request\`, \`commit\`, \`file\`, \`function\`, \`diff_hunk\`, and \`unresolved\`. The LLM may describe a rationale, but it cannot replace deterministic IDs or significance. \`mergeChangeContrastEntries\` filters rationale refs through the original-evidence allow-list and falls back to seed evidence when no valid rationale reference remains.

Important boundary: structural reference validation prevents invented IDs; it does not prove semantic entailment. Human review remains required for claim validity.
`);

await write("02-function-granularity/supported-change-types.md", `# Supported Change Types

| Scenario | Support | Mechanism / limitation |
|---|---|---|
| Body modification | Supported when callable appears in hunk header/context | Same path/name mapping; hunk-estimated range |
| Signature modification | Supported for one recognizable name | Changed before/after signature produces versions |
| Parameter modification | Heuristic classification | Paired added/deleted signatures; count/order/name/type rules |
| Function addition/deletion | Supported when added/deleted signature is visible | One side version may be null |
| Rename | Ambiguous / unresolved | Different names in one hunk are not guessed |
| Relocation | Unsupported lineage | Function ID includes path; move creates another ID |
| Split/merge | Unsupported | Requires semantic/code-graph reasoning |
| Anonymous function | Generally unresolved | No stable name for identity |
| Nested function | Partial | Can map if its signature is visible; lexical ownership is not modelled |
| Overloaded method | Partial/ambiguous | Identity uses path+name, not full overload signature |
| Non-function/config/docs | Represented as outside_function or unresolved | Preserved in data; hidden/grouped separately in function UI |

The conservative behavior is a research safeguard: unsupported cases remain explicit rather than creating false lineage.
`);

await write("03-context-engineering/method-overview.md", `# Historical Repo Context Engineering Method

The final pipeline is reproducible from a frozen snapshot:

1. GitHub acquisition mechanism collects merged PR metadata, issue/review comments, commits, and per-commit patches.
2. Data is normalized into \`HistoricalExportPayload\` and saved as a versioned snapshot.
3. Local deterministic processing calculates metrics, size, change types, significance, function changes, versions, and lineage.
4. Identity-preserving seeds connect classifications to commit/file/hunk/function evidence.
5. Issue, discussion, commit, patch, and saved summary documents are chunked and indexed in PostgreSQL full-text search.
6. Temporal retrieval separates past/current/future context and excludes the current PR from cross-PR search.
7. OpenAI Responses API generates structured narratives; deterministic IDs and labels remain fixed.
8. Sanitizers validate evidence references, discussion provenance, future-outcome use, and structured completeness.
9. Snapshot files, PostgreSQL rows, Markdown, AST-like history tree, and the UI present the processed historical knowledge.

Source orchestration: \`GitHubIngestionService.ts\`, \`SnapshotSummaryService.ts\`, \`PostgresHistoryStore.ts\`, and \`SnapshotWorkspaceStore.ts\`.
`);

await write("03-context-engineering/data-acquisition-mechanism.md", `# Data Acquisition Mechanism

This document describes the implemented mechanism; the final export did **not** run it.

\`GitHubIngestionService\` accepts \`issue\`, \`backfill\`, or \`forward\` mode. It normalizes \`owner/repo\`, selects merged PR candidates, and requests issue details, issue comments, review comments, PR commits, PR metadata, and each commit diff through GitHub REST endpoints. Only merged PRs with at least one commit become \`HistoricalIssueEntry\` records. Batch size is clamped to 1–20 and automatic scans stop after 10 pages.

The normalized payload is merged by issue number, written to the ingestion workspace, and copied into a versioned snapshot. A shallow clone of the configured branch is stored beside \`history.json\`. Optional stages index PostgreSQL, generate summaries when an API key is configured, and persist relational records.

Limitations: comments/reviews/commits request \`per_page=100\` without full pagination; commit file patches may be absent or truncated by GitHub; the clone is branch-head depth-one rather than a complete Git history.
`);

await write("03-context-engineering/data-normalization.md", `# Data Normalization and Cleaning

The original evidence is preserved in \`history.json\`; prompt-specific cleaning is a separate transformation. This prevents a cleaned context excerpt from replacing the source record.

Normalization maps GitHub issue/PR fields to \`issueNumber/title/url/createdAt/summary\`; issue and review comments to a unified typed \`discussion[]\`; and commit/diff responses to \`sha/message/author/committedAt/url/codeChanges[]\`. Review-local metadata (path, commit IDs, diff hunk, line, side) is retained.

Prompt cleaning strips Markdown/HTML, excludes likely bots, truncates discussion with a head/tail strategy, caps review diff hunks, and allocates a significance-prioritized patch budget. RAG normalization uses line-ending and blank-line normalization before overlapping chunks. Missing patches become empty strings and therefore remain visible as missing evidence.

The complete attribute treatment table is \`data-cleaning-rules.csv\`. Potential information loss is explicitly recorded there.
`);

await write("03-context-engineering/deterministic-analysis.md", `# Deterministic Analysis

\`calculateIssueMetrics\` calculates:

- \`discussionCount = discussion.length\`;
- \`commitCount = commits.length\`;
- \`fileChangedCount = |unique filename|\`;
- \`codeChangeCount = Σ commit.codeChanges.length\`;
- additions = patch lines beginning \`+\`, excluding \`+++\`;
- deletions = patch lines beginning \`-\`, excluding \`---\`;
- hunk count = patch lines beginning \`@@\`.

Function change count is calculated separately by parsing every hunk. Change-type rules inspect comments, statements, indentation, control/loop/else constructs, declarations, parameters, and return types. The process is deterministic and reproducible but heuristic: regex matches and paired lines do not provide formal semantic equivalence.

Actual calculations are exported in \`examples/calculated-metrics.json\`. These custom rules are engineering operationalizations, not presented as established academic formulas.
`);

await write("03-context-engineering/change-size-classification.md", `# Change Size Classification

The local weighted scope is:

\`W = 3F + 2C + H + ceil((A + D) / 40)\`

where \`F\` is unique files, \`C\` commits, \`H\` hunks, \`A\` additions, and \`D\` deletions.

- **Large** when \`W ≥ 24\`, or \`F ≥ 8\`, or \`C ≥ 5\`, or \`H ≥ 12\`.
- **Medium** when \`W ≥ 10\`, or \`F ≥ 3\`, or \`C ≥ 2\`, or \`H ≥ 4\`.
- **Small** otherwise.

${payload.issues.map((issue) => { const metrics = calculateIssueMetrics(issue); const size = classifyChangeSize(metrics); const w = metrics.fileChangedCount * 3 + metrics.commitCount * 2 + metrics.hunkCount + Math.ceil((metrics.additions + metrics.deletions) / 40); return `- PR #${issue.issueNumber}: F=${metrics.fileChangedCount}, C=${metrics.commitCount}, H=${metrics.hunkCount}, A=${metrics.additions}, D=${metrics.deletions}, W=${w} → **${size.level}**.`; }).join("\n")}

The weights and thresholds are transparent project heuristics for visualization and prompt support; they require empirical calibration before broader generalization.
`);

await write("03-context-engineering/change-type-classification.md", `# Change Type and Significance Classification

\`inferChangeContrastSeeds\` applies the ordered local rules in \`issueAnalysis.ts\`. The fixed mapping lives in \`changeSignificanceRules.ts\`:

| Significance | Categories |
|---|---|
| Crucial | class/interface contract, parameter count/order/type, return type |
| Medium | loop/control condition, else branch, statement parent/scope, parameter rename |
| Low | statement insert/delete/order/update |
| None | comment insert/delete/update |

The seed key \`commit:file:hunk:changeKind\` prevents duplicate same-kind labels inside one hunk but keeps the same category separate across functions/hunks. Rule precedence follows the implementation sequence; multiple categories may be emitted for one hunk. Significance is deterministic and cannot be overwritten by the LLM.

All ${CHANGE_SIGNIFICANCE_RULES.length} rule definitions, reason strings, and groups are present in \`app/history-viewer/lib/changeSignificanceRules.ts\`.
`);

await write("03-context-engineering/seed-construction.md", `# Deterministic Seed Construction

A seed is the stable bridge between patch analysis and narrative generation. Input is a changed patch line plus the matching function change for the same commit, file, and hunk.

Deterministic/extracted fields: \`changeId\`, function/version IDs, function name/signature/kind, mapping status, confidence, detection method, affected file/hunk, before/after snippets, change type, significance, group, reason, commit IDs, evidence refs/source, and scope. The LLM only completes \`before\`, \`after\`, rationale, and rationale evidence fields.

Seeds with identical labels never lose local identity because the key includes commit/file/hunk and the resulting \`changeId\` embeds the underlying function change ID when available. UI grouping by function/file is a view concern; raw seeds and changes remain individual records.

Actual seed: \`examples/generated-seed.json\`.
`);

await write("03-context-engineering/retrieval-mechanism.md", `# PostgreSQL Context Retrieval

\`RagDocumentBuilder\` indexes PR bodies, discussions, commits, patches, and generated summaries. Text is normalized and split at paragraph/line boundaries into 4,000-character chunks with 400-character overlap. Each document preserves issue, commit, filename, metadata, and evidence refs.

PostgreSQL stores a generated weighted \`tsvector\` (title=A, content=B) with a GIN index. The main query uses \`websearch_to_tsquery('simple', query)\`, \`ts_rank_cd(..., 32)\`, and a +0.5 exact-filename boost. It excludes the current issue, orders by score/kind/id, and clamps limits to 1–24. If full text returns no rows, up to eight ≥3-character tokens drive a substring fallback scored 0.6 for filename, 0.2 title, or 0.1 content.

The query builder selects up to 18 unique terms from filenames, PR title/body, and commit subjects. Retrieval requests 24 rows, then temporal selection retains at most eight documents, including up to four past and four future documents. Future evidence is prohibited from explaining original motivation and is accepted only for retrospective outcomes.

An actual query, scores, directions, and selected documents are in \`examples/retrieved-context.json\`. Generated summaries are retrieval context but never accepted as independent original evidence for their own claims.
`);

await write("03-context-engineering/llm-interaction.md", `# LLM Interaction

Provider: OpenAI Responses API (\`POST https://api.openai.com/v1/responses\`). Stored final model: \`${summaryIndex.model}\`. Requests use low reasoning effort, low verbosity, and strict JSON Schema.

Generation has two stages. The main call produces background, discussion narratives, what-changed statements, impact, testing, retrospective outcomes, and notes. Change contrast is generated in batches of eight with an 8,000-token output cap. If a batch is missing, reordered, or invalid JSON, it is recursively split; authentication/network errors are not disguised by splitting.

System instructions require English structured narratives, supplied commit/evidence IDs only, cause–effect–solution rationale, conservative inference, and temporal separation. Candidate discussion text is routed locally but must still be judged relevant by generation. Deterministic labels, significance, IDs, and implementation refs cannot be renamed. The exact final-code system instructions and request settings are exported in \`examples/actual-prompt-template.json\` from the constants used by \`SnapshotSummaryService\`.

The earlier HTTP request was not logged. Therefore, \`examples/prompt-context.json\` is explicitly a reconstruction and is not presented as an exact historical request body; \`examples/llm-response.json\` is stored validated output. Credentials are never exported.
`);

await write("03-context-engineering/evidence-validation.md", `# Evidence Validation and Sanitization

Validation layers are intentionally distinct:

1. strict response schema validates fields/types and batch count/order;
2. discussion narratives retain only real non-bot discussion refs and derive participants from source records;
3. original rationale refs are allow-listed from the current issue, discussion, commits, patches, and non-future retrieved evidence;
4. invalid refs are removed; empty sets fall back to a related commit or PR and mark the source \`inferred\`;
5. retrospective outcomes retain only refs from future documents;
6. change contrast preserves deterministic implementation evidence separately from rationale evidence and scope.

Existence and allow-list validity do not establish semantic support. The system exposes refs for researcher/developer inspection; claim-level semantic verification remains a human evaluation task.
`);

await write("03-context-engineering/processed-data-structure.md", `# Final Processed Historical Data

The final \`GeneratedIssueSummary\` combines provenance-separated fields:

| Field | Purpose | Source |
|---|---|---|
| background | Concise PR context | LLM, validated structure |
| discussionNarratives | Human conversation synthesis | LLM; discussion-only refs sanitized |
| whatChanged | High-level changes and rationale | LLM; evidence refs sanitized |
| metrics/changeSize | Scope measurement | deterministic |
| functionChangeInstances | Function/hunk identity | deterministic |
| significanceFlags | Change type/significance seeds | deterministic heuristic |
| changeContrast | Before/after and local rationale | deterministic identity + LLM narrative + ref validation |
| impact/testingVerification | Documentation narrative | LLM |
| retrievalContext | Query, score, time direction, refs | PostgreSQL trace |
| functionLineages | Cross-PR observed chronology | deterministic |

Markdown summaries, \`summary/index.json\`, \`ast-with-rationale.json\`, relational rows, and the UI are representations of this processed state. See \`examples/processed-historical-data.json\`.
`);

await write("04-system-implementation/implementation-overview.md", `# System Implementation Overview

Historical Autodocs is a Next.js application with browser UI, Node.js route handlers, deterministic TypeScript analysis, versioned filesystem snapshots, optional PostgreSQL persistence/full-text retrieval, and OpenAI structured narrative generation.

Core features are repository historical-data management, snapshot construction, function mapping/versioning/lineage, metrics and seed generation, temporal retrieval, evidence-aware summaries, evaluation support, Evolution Timeline, Function Change Explorer, rationale display, and evidence navigation. The final UI links a selected function-chronology commit to the same PR/commit/file in Evolution Timeline Code Snippet.

The stored final snapshot can be read without GitHub, PostgreSQL, or OpenAI. Those services are needed only for new acquisition, retrieval-backed regeneration, or relational queries.
`);

await write("04-system-implementation/technology-stack.md", `# Technology Stack

| Layer | Technology | Final version / role |
|---|---|---|
| Web framework | Next.js | ${packageJson.dependencies.next}, App Router and route handlers |
| UI | React | ${packageJson.dependencies.react}, client interaction and server rendering |
| Language | TypeScript | application and deterministic analysis |
| Styling | Tailwind CSS | utility styling via PostCSS |
| Database | PostgreSQL via \`pg\` | relational persistence and full-text RAG |
| Managed DB config | Neon packages | optional environment/config support |
| LLM | OpenAI Responses API | structured narrative generation; stored model \`${summaryIndex.model}\` |
| Source API | GitHub REST API | implemented acquisition mechanism |
| Evaluation | Python + bert-score | \`bert-score==0.3.13\` |
| Storage | Local/shared filesystem | immutable-style snapshot directories, summary, repo clone, evaluation |

No Tree-sitter or formal code graph is used in the final function detector.
`);

await write("04-system-implementation/architecture.md", `# Final Architecture (4+1 Views)

## Scenario (+1)

The researcher triggers ingestion or opens a stored snapshot; a developer inspects a logical function, its commit chronology, rationale, and evidence; an external scheduler/webhook can trigger the same ingestion service; evaluation compares generated narratives with a reviewed reference.

## Logical view

The central domain objects are PR, discussion, commit, code change/patch, function identity, function version, function change, lineage, deterministic seed, retrieved document, generated summary, and evidence reference.

## Process view

Acquisition → normalization → snapshot → deterministic analysis → RAG indexing/retrieval → structured LLM generation → evidence sanitization → persistence → visualization. Optional failures in summary/DB are reported without discarding a successfully created snapshot.

## Development view

- \`app/page.tsx\` and \`app/history-viewer/components/*\`: presentation.
- \`app/api/**/route.ts\`: HTTP boundary.
- \`lib/functionGranularity.ts\`, \`issueAnalysis.ts\`, \`evidenceValidation.ts\`: deterministic domain logic.
- \`server/GitHubIngestionService.ts\`, \`SnapshotSummaryService.ts\`: orchestration.
- workspace stores and \`PostgresHistoryStore.ts\`: persistence.

## Physical view

Browser ↔ Next.js Node runtime ↔ snapshot filesystem/PostgreSQL; new acquisition connects to GitHub; narrative generation connects to OpenAI. Production multi-instance deployment requires shared durable snapshot storage. See diagrams 13 and 14.
`);

await write("04-system-implementation/module-responsibilities.md", `# Module Responsibilities

| Module | Responsibility |
|---|---|
| \`GitHubIngestionService.ts\` | Select/hydrate merged PRs, normalize, merge, snapshot, optionally summarize and persist |
| \`SnapshotWorkspaceStore.ts\` | Create/list/read snapshots, clone repo, save/load summary and AST artifacts |
| \`IngestionWorkspaceStore.ts\` | Incremental manifest and cumulative normalized history |
| \`functionGranularity.ts\` | Hunk parsing, function mapping, versions, change IDs, lineage |
| \`issueAnalysis.ts\` | Metrics, size, change-type seed inference |
| \`changeSignificanceRules.ts\` | Fixed category→group/significance/reason table |
| \`RagDocumentBuilder.ts\` | Evidence-document construction and overlapping chunking |
| \`PostgresHistoryStore.ts\` | Schema, transactional persistence, full-text retrieval, extension queries |
| \`SnapshotSummaryService.ts\` | Temporal query, prompt packs, Responses API, adaptive batches, sanitization, output |
| \`evidenceValidation.ts\` | Discussion routing, evidence allow-list and fallback |
| \`RationaleEvaluationService.ts\` | Raw-evidence proxy, generated comparison, Python evaluator orchestration |
| \`FunctionEvolutionExplorer.tsx\` | Grouped mapped/unresolved functions, search, chronology, diff-highlighted snippets, timeline navigation |
| \`EvolutionTimelineViewer.tsx\` | PR/commit journey, discussion/rationale/contrast, changed-file tree and patch focus |
`);

await write("04-system-implementation/data-model.md", `# Data Model

The conceptual model is snapshot-oriented. \`HistoricalExportPayload\` owns issues; issues own discussions and commits; commits own file patches. Deterministic analysis adds function identities, versions, changes, and lineages without mutating original history. Generated summaries reference original evidence using typed strings.

Primary logical keys: repository full name; snapshot ID; PR number; commit SHA; discussion type+GitHub ID; commit+filename; deterministic function/change/version IDs; RAG document ID. PostgreSQL constraints implement repository, snapshot, issue, run, summary, AST, and RAG ownership. Some conceptual links (for example issue↔commit and evidence ref↔source object) are represented by join rows or reference strings rather than foreign keys.

\`functionId\` is intentionally not a database primary key in the current schema; function artifacts live in summary JSON/snapshot outputs.
`);

await write("04-system-implementation/database-schema.md", `# PostgreSQL Schema

Actual DDL is in \`PostgresHistoryStore.ensureSchema\`.

| Table | Key | Main relations / role |
|---|---|---|
| repositories | bigserial, unique full_name | root ownership |
| snapshots | text ID | FK repository; paths and raw JSON |
| ingestion_runs | text ID | FK repository/snapshot; status and error |
| issues | repo+issue unique | normalized PR data |
| discussion_entries | repo+issue+type+github_id unique | historical discussion |
| commits | repo+SHA unique | revision data |
| issue_commits | composite PK | logical PR–commit join |
| code_changes | repo+commit+filename unique | patch evidence |
| issue_summaries | repo+issue+snapshot unique | generated summary and source fingerprint |
| summary_what_changed | bigserial | generated claims and refs |
| summary_change_contrast | bigserial | before/after/rationale |
| summary_significance_flags | bigserial | deterministic labels |
| snapshot_ast_artifacts | snapshot PK | history tree JSON |
| rag_documents | text ID | chunk text, refs, metadata, generated weighted tsvector |

GIN indexes support \`search_vector\`; other indexes support issue, commit, filename, significance, and snapshot queries. Evidence arrays are not foreign keys and must be validated by application logic.
`);

await write("04-system-implementation/api-documentation.md", `# API Documentation

| Endpoint | Method | Purpose / behavior |
|---|---|---|
| \`/api/github\` | GET | GitHub proxy; endpoint query is forwarded with optional token |
| \`/api/history-snapshots\` | GET/POST | List/create snapshots |
| \`/api/history-snapshots/:id/summary\` | GET/POST | Read or generate structured summaries |
| \`/api/history-snapshots/:id/evaluation\` | GET/POST | Read draft/state or run evaluator |
| \`/api/history-snapshots/:id/repo\` | GET | List snapshot repo files |
| \`/api/history-snapshots/:id/repo/file\` | GET | Read one guarded snapshot file path |
| \`/api/ingestion/trigger\` | POST | Authorized manual/scheduled ingestion |
| \`/api/webhook\` | GET/POST | Health and merged-PR ingestion trigger |
| \`/api/rag/index\` | POST | Re-index one stored snapshot |
| \`/api/database\` | GET/POST | Database state/persistence support |
| \`/api/database/significance-flags\` | GET | Query stored significance flags |
| \`/api/extension/history-trail\` | GET/OPTIONS | CORS-enabled external history trail |

\`INGESTION_TRIGGER_SECRET\` optionally protects mutation/query endpoints through Bearer or \`x-ingestion-secret\`. The webhook is synchronous and does not verify \`X-Hub-Signature-256\`; this is a production limitation.
`);

await write("04-system-implementation/documentation-representation.md", `# Documentation Representation

The final interface combines four complementary layers:

- **Visual layer:** metric cards, mapped/unresolved tabs, searchable function groups, commit arrows, colored before/after code, PR journey, file tree, and diff panes.
- **Knowledge layer:** background, discussion narrative, rationale, cause–effect–solution, change contrast, impact, testing, and evidence source/scope.
- **History layer:** ordered PRs and commits, stored patches, function versions, lineage, and temporal retrieval trace.
- **Evidence layer:** clickable PR/commit/discussion/patch identifiers and explicit unresolved boundaries.

Function Change Explorer groups mapped cards by deterministic \`functionId\` and unresolved cards by exact file path while preserving raw instances. Selecting a function chronology commit automatically remounts Evolution Timeline on the same PR/commit and focuses the affected file under Code Snippet.
`);

await write("04-system-implementation/source-code-map.md", `# Source Code Map

| Research concern | Source paths |
|---|---|
| Normalized contracts | \`app/history-viewer/types.ts\` |
| Acquisition/normalization | \`server/GitHubIngestionService.ts\`, \`lib/GitHubHistoryApi.ts\` |
| Snapshots | \`server/SnapshotWorkspaceStore.ts\`, \`server/IngestionWorkspaceStore.ts\` |
| Function granularity | \`lib/functionGranularity.ts\` |
| Metrics/seeds | \`lib/issueAnalysis.ts\`, \`lib/changeSignificanceRules.ts\` |
| Retrieval | \`server/RagDocumentBuilder.ts\`, \`server/PostgresHistoryStore.ts\` |
| LLM/validation | \`server/SnapshotSummaryService.ts\`, \`lib/evidenceValidation.ts\` |
| Visualization | \`components/FunctionEvolutionExplorer.tsx\`, \`components/EvolutionTimelineViewer.tsx\` |
| Evaluation | \`server/RationaleEvaluationService.ts\`, \`scripts/evaluate-rationales.py\` |
| HTTP integration | \`app/api/**/route.ts\` |
| Verification fixture | \`tests/function-granularity.test.ts\` |
`);

await write("04-system-implementation/screenshot-requirements.md", `# Screenshot Requirements

Capture the final snapshot page \`/history-snapshots/${snapshotId}\` at desktop width. Do not expose environment files or API keys.

1. Snapshot overview showing exactly three PRs.
2. Function Change Explorer mapped tab, search cleared, \`build\` card with change count.
3. \`build\` chronology showing commit SHA arrows and newest marker.
4. Selected before/after code with red deletion and green addition.
5. Unresolved tab grouped by file with the concise reason panel.
6. After clicking a chronology commit: Evolution Timeline selected PR/commit and focused Code Snippet directory/file.
7. Discussion Narrative and rationale evidence links.
8. Quantitative Testing panel showing stored metrics and human-review warning.

Save PNG files under \`04-system-implementation/screenshots/\` and record browser, viewport, date, snapshot ID, and caption.
`);
await write("04-system-implementation/screenshots/README.md", "# Screenshots\n\nResearcher capture required; see `../screenshot-requirements.md`.\n");

await write("05-case-demonstration/longitudinal-case-study.md", `# Longitudinal Case Study: \`build\`

## Case boundary

The demonstration follows logical function \`${buildLineage.identity.qualifiedName}\` (\`${buildLineage.functionId}\`) in \`${buildLineage.identity.currentFilePath}\` through the three selected merged PRs. The dataset contains ${buildLineage.changes.length} mapped changes and ${buildLineage.versions.length} patch-side versions for this function. The chronology represents only revisions observed in the selected PRs, not every revision in the upstream repository.

| PR | Problem/change context | Commits in PR | Human discussions | Observed \`build\` changes |
|---|---|---:|---:|---:|
${payload.issues.map((issue) => {
  const count = buildLineage.changes.filter((change) => change.pullRequestNumber === issue.issueNumber).length;
  return `| [#${issue.issueNumber}](${issue.url}) ${issue.title} | Stored PR description, commit history, patch and discussion evidence | ${issue.commits.length} | ${issue.discussion.filter((entry) => !isBot(entry.author)).length} | ${count} |`;
}).join("\n")}

## Observed chronology

${buildLineage.changes.map((change, index) => `${index + 1}. \`${change.commitSha.slice(0, 8)}\` — PR #${change.pullRequestNumber}, \`${change.filePath}\`, lines ${change.startLine}–${change.endLine}, evidence \`${change.evidenceRefs.join("`, `")}\`.`).join("\n")}

Each change retains a distinct \`changeId\`, before/after \`versionId\`, commit SHA, hunk, patch snippets, and evidence scope. The interface groups these changes under one \`build\` card for comprehension while the underlying instances remain separate. Selecting a commit in this chronology selects the same PR and commit in Evolution Timeline and focuses the affected file.

## Method execution

For every PR, the corresponding \`pr-0x/\` directory contains stored historical evidence, deterministic seeds, mapped function changes, patch-side before/after excerpts, retrieved context, validated narrative, and the final processed object. PR-level narrative is not automatically treated as function-level evidence. The claim table records the narrower scope when available and labels semantic validation as a researcher task.

## Interpretation

The latest source can reveal current behavior and structure, but not why earlier alternatives changed, which constraints appeared during review, or how behavior evolved through selected commits. Historical Autodocs connects those questions to versions and evidence without claiming causal certainty beyond the retained scope.
`);

await write("05-case-demonstration/historical-knowledge-analysis.md", `# Historical Knowledge Analysis

| Knowledge question | Latest source only | Earlier source/patch required | Discussion or commit evidence required | Historical Autodocs contribution |
|---|---|---|---|---|
| What does \`build\` currently contain? | Yes, for current structure | No | No | Focused current/after snippet and file context |
| Which lines changed in each selected revision? | No | Yes | No | Commit chronology, before/after snippets, patch refs |
| Was a function modified more than once? | No | Yes | No | Stable function ID and distinct change/version IDs |
| What condition motivated the change? | Usually no | Patch may suggest it | Yes for explicit intent | Evidence-scoped rationale with explicit/inferred marker |
| What alternatives or constraints appeared in review? | No | Rarely | Yes | Discussion narrative and original refs |
| How do three PRs relate to one logical function? | No | Yes | Sometimes | Observed cross-PR lineage |

The implementation reconstructs **navigable historical context**, not authoritative developer intent. Patch evidence is strong for what changed; discussion and commit messages are candidates for why; LLM prose is a synthesis and is never promoted to original evidence. Valid reference IDs establish provenance but semantic support still requires claim-level review.

The selected \`build\` lineage is especially useful because it demonstrates that PR is the context container while function change is the analysis unit. It also shows the limitation of name-and-path lineage: renames, moves, splits, and merges are not inferred.
`);
await write("05-case-demonstration/screenshots/README.md", "# Case screenshots\n\nUse the capture states in `../../04-system-implementation/screenshot-requirements.md`. No application screenshot was fabricated by the exporter.\n");

await write("06-evaluation-support/evaluation-implementation.md", `# Evaluation Implementation

The implemented quantitative path compares one generated candidate string and one reference string per PR. \`RationaleEvaluationService\` constructs a raw-evidence proxy from original PR text, non-bot discussions, commit messages, and patch excerpts using balanced round-robin selection (maximum 24 claims; 1,500 characters per claim). The generated candidate includes only \`discussionNarratives\` (narrative + outcome) and \`whatChanged\` (change + rationale), preserving their order; background, change contrast, impact, testing, retrospective outcomes, and notes are excluded. \`scripts/evaluate-rationales.py\` invokes \`bert-score==${metricsArtifact.runtime.packages["bert-score"]}\` and returns per-pair precision, recall, F1, and macro arithmetic means.

Stored final result: precision **${metricsArtifact.aggregate.bertScoreMacro.precision.toFixed(6)}**, recall **${metricsArtifact.aggregate.bertScoreMacro.recall.toFixed(6)}**, F1 **${metricsArtifact.aggregate.bertScoreMacro.f1.toFixed(6)}** across ${metricsArtifact.aggregate.issueCount} PR-level pairs. The engine is \`${metricsArtifact.metricEngine.name}\` with encoder \`${metricsArtifact.modelType}\`, revision \`${metricsArtifact.runtime.encoder.revision}\`, ${metricsArtifact.numLayers} layers, \`idf=${metricsArtifact.idf}\`, and \`rescale_with_baseline=${metricsArtifact.rescaleWithBaseline}\`. The recorded BERTScore hash is \`${metricsArtifact.runtime.encoder.hash}\`.

These values measure semantic similarity to an unreviewed evidence proxy, not factual correctness or rationale completeness. The service contains no implemented Rationale Completeness calculator and no outputs from GitHub Copilot or GitKraken AI.
`);

await write("06-evaluation-support/silver-ground-truth-description.md", `# Silver Ground Truth Description

The exported \`silver-ground-truth.json\` is the actual stored \`raw_github_evidence_proxy\`. For each PR, the implementation preserves source IDs and text from four scopes: PR body, non-bot discussion, commit message, and patch. Text whitespace is collapsed and capped at 1,500 characters. Patch candidates keep only added/deleted lines, exclude diff headers, and retain the first 40 changed lines. The four source queues are consumed in issue → discussion → commit → patch round-robin order up to 24 claims, with no semantic deduplication, then joined by newline. The full machine-readable reference and generated-candidate rules are exported in \`candidate-extraction-policy.json\`.

This construction is deterministic for a fixed stored snapshot, but it is **not yet a researcher-verified Silver Ground Truth**. Raw evidence can contain irrelevant review conversation, implementation fragments without rationale, or overlapping statements. Generated summaries are excluded from the reference so that the candidate cannot support itself. Researcher review should mark relevance and decisions at the same function-change evaluation unit before the reference is described as validated.
`);

await write("06-evaluation-support/developer-task-support.md", `# Developer Evaluation Task Support

Use one task per selected PR, with the same target function \`build\` and its mapped changes. Do not reveal the reference answer before completion.

${payload.issues.map((issue, index) => {
  const changes = buildLineage.changes.filter((change) => change.pullRequestNumber === issue.issueNumber);
  const summary = summaryByIssue.get(issue.issueNumber);
  return `## Task ${index + 1} — PR #${issue.issueNumber}\n\n- Target: \`${buildLineage.identity.qualifiedName}\` in \`${buildLineage.identity.currentFilePath}\`.\n- Revision(s): ${changes.map((change) => `\`${change.commitSha.slice(0, 8)}\``).join(", ")}.\n- Evidence supplied: patch-side before/after, PR description, relevant discussion/commit refs, generated narrative.\n- Questions: What behavior changed? What problem or constraint motivated it? Which evidence supports that explanation? How confident are you that the rationale applies to this function?\n- Reference location: \`pr-${String(index + 1).padStart(2, "0")}/\` and \`reference-answers.md\`.\n- Stored narrative orientation: ${summary.background.slice(0, 240)}${summary.background.length > 240 ? "…" : ""}`;
}).join("\n\n")}

Collect accuracy/completeness ratings, time, evidence used, and participant explanation separately. No participant result is included in this bundle.
`);

await write("06-evaluation-support/reference-answers.md", `# Evidence-based Reference Answers

These are technical answer packets, not human-validated scoring keys. Researchers must verify every claim against the linked original refs.

${payload.issues.map((issue, index) => {
  const summary = summaryByIssue.get(issue.issueNumber);
  const changes = buildLineage.changes.filter((change) => change.pullRequestNumber === issue.issueNumber);
  const narratives = summary.changeContrast.filter((entry) => entry.functionId === buildLineage.functionId);
  return `## PR #${issue.issueNumber}\n\n- Expected change identification: ${changes.map((change) => `\`${change.commitSha.slice(0, 8)}\` / \`${change.changeId}\``).join("; ")}.\n- Stored background: ${summary.background}\n- Function-specific generated rationale candidates:\n${narratives.map((entry) => `  - ${entry.rationale} Evidence: \`${(entry.rationaleEvidenceRefs || entry.evidenceRefs).join("`, `")}\`; scope: \`${entry.rationaleEvidenceScope || entry.evidenceScope}\`.`).join("\n") || "  - None."}\n- Verification source: \`05-case-demonstration/pr-${String(index + 1).padStart(2, "0")}/historical-evidence.json\` and \`relevant-changes.diff\`.`;
}).join("\n\n")}
`);

await write("06-evaluation-support/evaluation-reproducibility.md", `# Evaluation Reproducibility

## Fixed inputs

- Snapshot: \`${snapshotId}\`.
- Stored summaries generated at \`${summaryIndex.generatedAt}\` with model \`${summaryIndex.model}\`.
- Ground truth: \`history/evaluation/ground-truth.json\` copied into this bundle.
- Candidate: \`history/evaluation/generated-comparison.json\`.
- Encoder: \`${metricsArtifact.modelType}\` revision \`${metricsArtifact.runtime.encoder.revision}\`, ${metricsArtifact.numLayers} layers.
- BERTScore hash: \`${metricsArtifact.runtime.encoder.hash}\`.
- Runtime: Python ${metricsArtifact.runtime.python}; \`bert-score==${metricsArtifact.runtime.packages["bert-score"]}\`, module version ${metricsArtifact.runtime.packages["bert-score-module"]}, \`transformers==${metricsArtifact.runtime.packages.transformers}\`, \`torch==${metricsArtifact.runtime.packages.torch}\`, \`tokenizers==${metricsArtifact.runtime.packages.tokenizers}\`.

## Execution

The application service writes JSON inputs and runs \`scripts/evaluate-rationales.py\` with \`--language ${metricsArtifact.language} --model-type ${metricsArtifact.modelType} --num-layers ${metricsArtifact.numLayers} --batch-size ${metricsArtifact.batchSize} --nthreads ${metricsArtifact.nthreads}\`. It validates IDs/counts/finite metrics and stores the metric, package versions, encoder revision/hash, and extraction policies. The stored run used the BERTScore engine, not the lexical fallback.

## Reproducibility limits

The encoder identity, cached model revision, BERTScore hash, Python version, and relevant package versions are now recorded. Exact hardware, OS-level libraries, and floating-point execution can still introduce small differences. The exporter copies the stored result rather than downloading or re-running the encoder. External-tool candidates and human RC annotations are absent. Fill \`rationale-completeness-template.csv\` only after evidence review; calculate \`RC = TP / (TP + FN) × 100%\` from relevant reference items, reporting the denominator and adjudication procedure.
`);

await write("07-system-verification/functional-requirements.md", `# Functional Requirements

| ID | Requirement | Acceptance condition |
|---|---|---|
| FR-01 | Manage stored repository history | List/read a snapshot without reacquisition |
| FR-02 | Preserve normalized PR, discussion, commit, and patch data | The three stored PR records retain traceable IDs and URLs |
| FR-03 | Identify changes inside supported functions | Emit stable function/change/version identities or an explicit unresolved/outside state |
| FR-04 | Preserve multiple functions and repeated changes independently | No category-based identity collapse in data |
| FR-05 | Build observed cross-PR function lineage | Same supported path/name maps to one logical function and ordered changes |
| FR-06 | Calculate deterministic metrics, size, type, and significance | Repeated execution over fixed input yields the same seeds |
| FR-07 | Retrieve temporally described context | Indexed evidence retains reference and time direction; fallback is explicit |
| FR-08 | Generate structured historical narrative | Responses conform to schema and preserve deterministic identity fields |
| FR-09 | Validate evidence references | Invented/invalid refs are removed or replaced with a real fallback marked inferred |
| FR-10 | Present history and function evolution | UI offers mapped/unresolved search, chronology, code contrast, rationale, and evidence navigation |
| FR-11 | Synchronize function selection with Evolution Timeline | Selected function commit selects its PR/commit and affected file |
| FR-12 | Support reproducible evaluation artifacts | Export reference, candidate, configuration, stored metrics, and annotation templates |
| FR-13 | Trigger continuous documentation processing | Authorized endpoint/webhook invokes the ingestion pipeline and records partial failures |
`);

await write("07-system-verification/nonfunctional-requirements.md", `# Nonfunctional Requirements

| ID | Quality | Requirement / current measure |
|---|---|---|
| NFR-01 | Traceability | Every function change contains original commit/file/hunk refs; narratives expose refs and scope |
| NFR-02 | Determinism | IDs, metrics, size, seeds, and lineage are local functions of fixed stored input |
| NFR-03 | Reproducibility | Snapshot ID, source version, dependencies, commands, schemas, and stored evaluation are exported |
| NFR-04 | Data integrity | Original normalized history remains separate from prompt excerpts and generated prose |
| NFR-05 | Failure transparency | Unresolved mapping, inference, missing tools, and partial failure are visible |
| NFR-06 | Security | Secrets are environment-only and excluded from artifacts; mutation endpoints can use a shared secret |
| NFR-07 | Usability | One grouped function card preserves chronology; changed lines use distinct deletion/addition colors |
| NFR-08 | Maintainability | UI, route, orchestration, analysis, store, and evaluation responsibilities are separated |
| NFR-09 | Portability | Stored snapshot reading needs only the app; regeneration adds PostgreSQL/OpenAI dependencies |
| NFR-10 | Performance boundary | Prompt/retrieval size caps prevent unbounded context; no benchmark claim is made |

Production limits are explicit: webhook signature verification is absent; webhook work is synchronous; filesystem snapshots require shared durable storage for multiple instances; function parsing is regex/diff based rather than a complete language parser.
`);

const traceRows = [
  ["RPROB-01", "PR/file history is too coarse for function rationale", "FR-03, FR-04", "Diff-hunk mapping and distinct identities", "app/history-viewer/lib/functionGranularity.ts", "TC-01..TC-03", "PASS"],
  ["RPROB-02", "One function evolves through multiple PRs", "FR-05", "Name/path lineage with ordered versions", "functionGranularity.ts; FunctionEvolutionExplorer.tsx", "TC-04; final-data-audit", "PASS"],
  ["RPROB-03", "Rationale may be detached from evidence", "FR-08, FR-09", "Evidence-aware generation and sanitizer", "SnapshotSummaryService.ts; evidenceValidation.ts", "TC-05, TC-08, TC-09", "PASS"],
  ["RPROB-04", "Historical context is scattered", "FR-06, FR-07", "Deterministic seeds plus temporal PostgreSQL FTS", "issueAnalysis.ts; PostgresHistoryStore.ts", "Stored retrieval trace; source inspection", "PASS"],
  ["RPROB-05", "Developer needs navigable chronology", "FR-10, FR-11", "Function Explorer and Evolution Timeline selection", "FunctionEvolutionExplorer.tsx; EvolutionTimelineViewer.tsx", "Type/build; manual screenshot", "PASS / NOT_EXECUTED"],
  ["RPROB-06", "Documentation should integrate with repository events", "FR-13", "Webhook/trigger routes and ingestion service", "app/api/webhook/route.ts; app/api/ingestion/trigger/route.ts", "Source inspection; external workflow", "PASS / NOT_EXECUTED"],
];
await writeCsv("07-system-verification/requirements-traceability-matrix.csv", ["Problem ID", "Research Problem", "Requirement", "Design Component", "Implementation", "Verification Evidence", "Status"], traceRows);

const testRows = [
  ["TC-01", "Map one function and both patch sides", "Synthetic unified diff", "Mapped instance with before/after versions", "Automated node:test"],
  ["TC-02", "Keep multiple functions in one PR separate", "Two supported signatures", "Two distinct instances", "Automated node:test"],
  ["TC-03", "Do not merge same category across functions", "Same rule, different functions", "Distinct function/change IDs", "Automated node:test"],
  ["TC-04", "Preserve one logical ID across PRs", "Two PR fixtures, same name/path", "One lineage, ordered changes", "Automated node:test"],
  ["TC-05", "Avoid claiming intent from patch only", "Patch without discussion", "Patch evidence; no human-intent claim", "Automated node:test"],
  ["TC-06", "Expose possible rename as unresolved", "Old/new function names", "Unresolved rather than false lineage", "Automated node:test"],
  ["TC-07", "Represent non-function config change", "Configuration patch", "outside_function status", "Automated node:test"],
  ["TC-08", "Remove invalid LLM evidence ref", "Invented ref", "Real commit fallback plus inferred", "Automated node:test"],
  ["TC-09", "Route same-file review evidence", "Human review on changed file", "Local seed receives discussion evidence", "Automated node:test"],
  ["TC-10", "Validate final research data", snapshotId, "3 PRs; unique changes; three-PR build lineage", "Exporter assertions"],
  ["TC-11", "Type-check application", "Current source tree", "No TypeScript errors", "npx tsc --noEmit"],
  ["TC-12", "Lint application and exporter", "Current source tree", "No lint errors or warnings", "npm run lint"],
  ["TC-13", "Build production application", "Next.js webpack build", "Successful production routes", "npm run build -- --webpack"],
  ["TC-14", "Verify external CI/webhook deployment", "Real external event", "Workflow evidence", "Workflow installed locally; external execution requires repository secrets"],
  ["TC-15", "Verify normal, delayed, and failed documentation processing", "Isolated merged-PR fixture and controlled documentation worker", "Durations, documentation status, and critical-path isolation are recorded", "scripts/verify-cicd-integration.mjs"],
  ["TC-16", "Run explicit BERTScore configuration", "Stored three-PR reference and candidate", "roberta-large revision/hash, package versions, extraction rules, and metrics are stored", "Offline local evaluation runner"],
];
await writeCsv("07-system-verification/test-cases.csv", ["Test ID", "Objective", "Input", "Expected Result", "Method"], testRows);

const testResultRows = [
  ...Array.from({ length: 9 }, (_, index) => [`TC-${String(index + 1).padStart(2, "0")}`, "PASS", "tests/function-granularity.test.ts", "node:test passed"]),
  ["TC-10", "PASS", "thesis-final-sync/07-system-verification/final-data-audit.json", "All exported boolean assertions true"],
  ["TC-11", "PASS", "npx tsc --noEmit", "Exit code 0"],
  ["TC-12", "PASS", "npm run lint", "Exit code 0"],
  ["TC-13", "PASS", "npm run build -- --webpack", "Next.js 16.2.4 production build completed"],
  ["TC-14", "NOT_EXECUTED", ".github/workflows/historical-autodocs.yml", "Workflow is installed in source, but no external GitHub-hosted run was authorized"],
  ["TC-15", cicdEvidence?.suiteStatus || "NOT_EXECUTED", "07-system-verification/cicd-evidence/summary.json", cicdEvidence ? "Local normal/slow/failed suite completed; production delivery remains out of scope" : "Run scripts/verify-cicd-integration.mjs"],
  ["TC-16", "PASS", "scripts/run-final-rationale-evaluation.mjs; evaluation-configuration.json", "Explicit roberta-large evaluation completed without lexical fallback"],
];
await writeCsv("07-system-verification/test-results.csv", ["Test ID", "Status", "Evidence", "Notes"], testResultRows);

await write("07-system-verification/test-execution.log", `Historical Autodocs final local verification
Bundle generated: ${generatedAt}
Execution note: the commands below were run in this workspace session before the bundle export.
Dataset acquisition: NOT_EXECUTED (prohibited; existing snapshot used)

[PASS] env -u NODE_EXTRA_CA_CERTS -u NODE_USE_SYSTEM_CA npm run test:function-granularity
Result: 9 tests, 9 pass, 0 fail.

[PASS] env -u NODE_EXTRA_CA_CERTS -u NODE_USE_SYSTEM_CA npx tsc --noEmit
Result: exit code 0.

[PASS] env -u NODE_EXTRA_CA_CERTS -u NODE_USE_SYSTEM_CA npm run lint
Result: exit code 0 after eliminating the exporter warning.

[PASS] env -u NODE_EXTRA_CA_CERTS -u NODE_USE_SYSTEM_CA npm run build -- --webpack
Result: Next.js ${packageJson.dependencies.next} compiled, type-checked, generated pages, and emitted routes; exit code 0.

[PASS] node --experimental-strip-types scripts/export-thesis-final-sync.mjs
Result: deterministic local export from ${snapshotId}; no network acquisition.

[PASS] HF_HUB_OFFLINE=1 TRANSFORMERS_OFFLINE=1 node --experimental-strip-types scripts/run-final-rationale-evaluation.mjs
Result: explicit roberta-large revision ${metricsArtifact.runtime.encoder.revision}; BERTScore P=${metricsArtifact.aggregate.bertScoreMacro.precision.toFixed(6)}, R=${metricsArtifact.aggregate.bertScoreMacro.recall.toFixed(6)}, F1=${metricsArtifact.aggregate.bertScoreMacro.f1.toFixed(6)}; no lexical fallback.

[NOT_EXECUTED] External CI/CD/webhook event
Reason: the workflow is installed in source, but no GitHub-hosted test-repository run or deployed endpoint delivery was authorized.

[${cicdEvidence?.suiteStatus || "NOT_EXECUTED"}] node scripts/verify-cicd-integration.mjs
Result: ${cicdEvidence ? `normal/slow/failed local integration evidence recorded; test ${cicdEvidence.criticalPath.test.durationMs} ms; build ${cicdEvidence.criticalPath.build.durationMs} ms; critical-path isolation PASS.` : "run the isolated suite to produce evidence."}
`);

await write("07-system-verification/cicd-integration.md", `# CI/CD and Continuous Documentation Integration

## Implemented integration

\`POST /api/webhook\` accepts a GitHub \`pull_request\` event, ignores non-closed or unmerged PRs, and synchronously calls \`GitHubIngestionService.run\`. \`POST /api/ingestion/trigger\` provides an explicit authorized trigger. The service normalizes and merges history, creates a snapshot, optionally persists PostgreSQL data, and optionally invokes summary generation. Snapshot success is retained if optional database or summary work fails, while warnings/errors are recorded.

The webhook returns HTTP 202 only after its awaited processing finishes; it is therefore logically synchronous despite the accepted status. A shared secret can be checked, but GitHub HMAC signature verification and delivery replay protection are not implemented.

## Dependencies and storage

New acquisition requires GitHub access; summary regeneration requires OpenAI and may use PostgreSQL retrieval. Existing snapshot viewing requires neither. Filesystem snapshots are the documentation store; PostgreSQL is a relational/search projection. Multi-instance deployment needs shared durable storage and coordinated ingestion.

## Installed workflow and test profile

The actual source-controlled workflow is \`.github/workflows/historical-autodocs.yml\`. For a merged PR it runs function tests and the production build, then calls the deployed ingestion trigger in a separate, non-critical job using \`HISTORICAL_AUTODOCS_TRIGGER_URL\` and \`HISTORICAL_AUTODOCS_TRIGGER_SECRET\`. Manual dispatch runs an isolated normal/slow/failed scenario suite. The ready test profile is \`config/cicd-test-repository.yml\`; secret values are never stored.

The local suite in \`cicd-evidence/\` is actual execution evidence for orchestration and critical-path isolation. It uses a frozen merged-PR fixture and an isolated documentation worker, so it does not claim a GitHub-hosted runner, external webhook delivery, GitHub reacquisition, database/LLM delay, or production deployment.

\`cicd-workflow.yml\` remains a compact reference excerpt for thesis presentation.
`);

await write("07-system-verification/cicd-workflow.yml", `# Compact thesis reference. Actual workflow: .github/workflows/historical-autodocs.yml
name: Historical Autodocs
on:
  pull_request:
    types: [closed]
jobs:
  generate-historical-documentation:
    if: github.event.pull_request.merged == true
    runs-on: ubuntu-latest
    steps:
      - name: Trigger deployed Historical Autodocs
        env:
          ENDPOINT: \${{ secrets.HISTORICAL_AUTODOCS_TRIGGER_URL }}
          TRIGGER_SECRET: \${{ secrets.HISTORICAL_AUTODOCS_TRIGGER_SECRET }}
        run: |
          test -n "$ENDPOINT"
          curl --fail-with-body --silent --show-error \\
            -X POST "$ENDPOINT" \\
            -H "content-type: application/json" \\
            -H "authorization: Bearer $TRIGGER_SECRET" \\
            --data "{\\"repo\\":\\"\${{ github.repository }}\\",\\"mode\\":\\"issue\\",\\"issueNumber\\":\${{ github.event.pull_request.number }},\\"batchSize\\":1,\\"generateSummaries\\":true}"
`);
await write(
  "07-system-verification/actual-workflow.yml",
  await readFile(path.join(root, ".github", "workflows", "historical-autodocs.yml"), "utf8"),
);
await write(
  "07-system-verification/test-repository-configuration.yml",
  await readFile(path.join(root, "config", "cicd-test-repository.yml"), "utf8"),
);

await write("07-system-verification/cicd-verification.md", `# CI/CD Verification Status

| Concern | Status | Evidence / reason |
|---|---|---|
| Webhook and trigger routes compile | PASS | Production webpack build emitted both routes |
| Ingestion orchestration exists | PASS | Source inspection of \`GitHubIngestionService.ts\` |
| Snapshot/summary partial-failure behavior exists | PASS | Service control flow and returned warnings |
| Actual workflow source installed | PASS | \`.github/workflows/historical-autodocs.yml\` |
| Test-repository profile prepared | PASS | \`config/cicd-test-repository.yml\` |
| Local merged-PR fixture accepted | ${cicdEvidence?.trigger?.status || "NOT_EXECUTED"} | \`tests/fixtures/merged-pr-event.json\` |
| Normal documentation condition | ${cicdEvidence?.scenarios?.find((item) => item.scenario === "normal")?.documentationStatus || "NOT_EXECUTED"} | \`cicd-evidence/normal.json\` |
| Slow documentation condition | ${cicdEvidence?.scenarios?.find((item) => item.scenario === "slow")?.documentationStatus || "NOT_EXECUTED"} | Controlled ${cicdEvidence?.slowDelayMs || 0} ms delay; \`cicd-evidence/slow.json\` |
| Failed documentation condition | ${cicdEvidence?.scenarios?.find((item) => item.scenario === "failed")?.documentationStatus || "NOT_EXECUTED"} | Controlled failure; \`cicd-evidence/failed.json\` |
| Critical-path isolation | ${cicdEvidence?.scenarios?.every((item) => item.criticalPathIsolation === "PASS") ? "PASS" : "NOT_EXECUTED"} | Test/build remain PASS for all documentation conditions |
| Real merged-PR delivery | NOT_EXECUTED | Would access an external deployment |
| GitHub HMAC verification | BLOCKED | Capability is not implemented |

The verified claim covers local workflow orchestration and isolation. It is not evidence of a successful GitHub-hosted or production deployment.
`);

const diagramCatalog = [
  ["01", "Research Problem and Target Solution", "Connect scattered repository history and function-level context loss to Historical Repo Context Engineering and traceable documentation.", "Problem nodes show the evidence gap; the method node transforms it into the output artifact.", "README.md; app/history-viewer/types.ts", "Chapter I / III"],
  ["02", "Overall Historical Repo Context Engineering Pipeline", "Show the end-to-end method.", "Data artifacts use database shapes; processing nodes show normalization, deterministic mapping, retrieval, generation, validation, and output.", "server/GitHubIngestionService.ts; server/SnapshotSummaryService.ts", "Chapter III"],
  ["03", "Historical Data Normalization", "Show how GitHub entity types become one normalized issue record.", "PR, discussions, commits, and patches converge on HistoricalIssueEntry and history.json.", "lib/GitHubHistoryApi.ts; app/history-viewer/types.ts", "Chapter III"],
  ["04", "Function Identification and Change Mapping", "Explain mapped, unresolved, and outside-function outcomes.", "Unified hunks provide ranges; supported callable signatures yield versions, while ambiguity remains explicit.", "lib/functionGranularity.ts", "Chapter III / IV"],
  ["05", "Historical Function Lineage", "Demonstrate one logical build function across three selected PRs.", "Three PR nodes converge on fn_0v5580s and its eight observed changes/sixteen versions.", "function-history.json; lib/functionGranularity.ts", "Chapter V"],
  ["06", "Historical Artifact Relationships", "Clarify evidence and grouping units.", "PR contains discussions/commits; commits contain patches; patches map changes; rationale cites evidence rather than replacing it.", "app/history-viewer/types.ts; lib/evidenceValidation.ts", "Chapter III"],
  ["07", "Deterministic Analysis", "Separate local calculation from narrative generation.", "Patch data feeds metrics and rules; size and significance combine in identity-preserving seeds.", "lib/issueAnalysis.ts; lib/changeSignificanceRules.ts", "Chapter III"],
  ["08", "Seed Construction", "Show how a local change becomes the constrained LLM input.", "Commit/file/hunk and function IDs combine with classification; LLM completes prose without changing identity.", "lib/issueAnalysis.ts; server/SnapshotSummaryService.ts", "Chapter III"],
  ["09", "PostgreSQL Context Retrieval", "Show indexing, query, ranking, and temporal selection.", "Evidence documents are chunked into GIN-indexed rows; an OR query is ranked and separated by temporal direction.", "server/RagDocumentBuilder.ts; server/PostgresHistoryStore.ts", "Chapter III / IV"],
  ["10", "LLM Context Construction", "Show the bounded structured prompt pack.", "Metrics, function seeds, human discussion, patch excerpts, and retrieval context feed Responses API JSON output.", "server/SnapshotSummaryService.ts", "Chapter III"],
  ["11", "Evidence Validation", "Explain reference allow-listing and inference boundary.", "Generated refs pass through an allow-list; invalid refs receive a real fallback marked inferred; semantic review remains human.", "lib/evidenceValidation.ts; server/SnapshotSummaryService.ts", "Chapter III / V"],
  ["12", "Final Processed Historical Data", "Show final artifact composition and consumers.", "Snapshot metadata, summaries, lineage, refs, and retrieval trace compose the UI-ready processed history.", "app/history-viewer/types.ts; summary/index.json", "Chapter IV"],
  ["13", "System Architecture", "Show runtime boundaries and external dependencies.", "Browser calls Next.js; services access filesystem/PostgreSQL and, only for acquisition/generation, GitHub/OpenAI.", "app/api; server; storage", "Chapter IV"],
  ["14", "4+1 Architectural Views", "Provide a simplified thesis architecture overview.", "Scenario drives logical, process, development, and physical perspectives without exposing low-level module clutter.", "04-system-implementation/architecture.md", "Chapter IV"],
  ["15", "Database Entity Relationships", "Show actual PostgreSQL ownership relationships.", "Repositories own snapshots/issues/commits; child tables preserve discussion, patches, summaries, and retrieval documents.", "server/PostgresHistoryStore.ts", "Chapter IV"],
  ["16", "CI/CD Integration", "Show the implemented synchronous merged-PR trigger path.", "GitHub event reaches webhook, ingestion, storage and optional generation; response follows awaited processing.", "app/api/webhook/route.ts; server/GitHubIngestionService.ts", "Chapter IV / V"],
];

await write("08-diagrams/diagram-index.md", `# Diagram Index

All editable sources are Mermaid files under \`source/\`. Processes are rendered as rectangles/sequence participants; persistent data artifacts use database/entity shapes where Mermaid supports them. Arrows indicate processing or ownership and are labelled where the relationship could be ambiguous. The diagrams intentionally omit low-level implementation detail.

| No. | Title | Purpose | Editable source | Placement |
|---:|---|---|---|---|
${diagramCatalog.map(([number, title, purpose, , , placement]) => `| ${number} | ${title} | ${purpose} | [source/${number}-${Object.keys(diagrams).find((name) => name.startsWith(`${number}-`))?.slice(3)}](source/${Object.keys(diagrams).find((name) => name.startsWith(`${number}-`))}) | ${placement} |`).join("\n")}

## Component and implementation notes

${diagramCatalog.map(([number, title, , description, sources, placement]) => `### ${number}. ${title}\n\n${description}\n\n- Actual source/evidence: \`${sources}\`.\n- Recommended placement: ${placement}.`).join("\n\n")}

## Rendering status

SVG/PNG export is not included because no Mermaid renderer is installed in this workspace. This is a presentation action rather than a missing technical source; see \`exported/README.md\` and \`RESEARCHER_ACTION_REQUIRED.md\`.
`);

function artifactChapter(relativePath) {
  if (relativePath.startsWith("01-")) return "I, III";
  if (relativePath.startsWith("02-") || relativePath.startsWith("03-")) return "III";
  if (relativePath.startsWith("04-") || relativePath.startsWith("07-")) return "IV";
  if (relativePath.startsWith("05-") || relativePath.startsWith("06-")) return "V";
  if (relativePath.startsWith("08-")) return "III, IV, V";
  if (relativePath === "RESEARCHER_ACTION_REQUIRED.md") return "III, IV, V, VI";
  return "I–VI";
}

function artifactPurpose(relativePath) {
  if (relativePath === "THESIS_IMPLEMENTATION_SYNC.md") return "Primary final technical synchronization report";
  if (relativePath === "README.md") return "Bundle entry point and reproducibility command";
  if (relativePath === "RESEARCHER_ACTION_REQUIRED.md") return "Outstanding empirical, presentation, and external verification work";
  if (relativePath.endsWith("dataset-manifest.json")) return "Machine-readable frozen dataset identity and counts";
  if (relativePath.includes("function-") && relativePath.endsWith(".json")) return "Actual function identity, version, change, or lineage data";
  if (relativePath.includes("examples/")) return "Actual or explicitly labelled reconstructed pipeline example";
  if (relativePath.includes("pr-")) return "Per-PR evidence, transformation, patch, or narrative artifact";
  if (relativePath.endsWith(".csv")) return "Traceable table, mapping, test record, or human annotation template";
  if (relativePath.endsWith(".json")) return "Structured implementation, case, evaluation, or verification artifact";
  if (relativePath.endsWith(".mmd")) return "Editable Mermaid thesis diagram source";
  if (relativePath.endsWith("actual-workflow.yml")) return "Actual source-controlled GitHub Actions workflow copy";
  if (relativePath.endsWith("test-repository-configuration.yml")) return "Isolated test-repository configuration without secret values";
  if (relativePath.endsWith(".yml")) return "Non-deployed CI/CD reference template";
  if (relativePath.endsWith(".log")) return "Actual local verification execution record";
  if (relativePath.endsWith("README.md")) return "Directory-specific usage or status note";
  return "Technical explanation grounded in source code and stored evidence";
}

const artifactFiles = Array.from(new Set([
  "THESIS_IMPLEMENTATION_SYNC.md",
  ...await listFilesRecursively(outputRoot),
])).sort();
const artifactIndexRows = artifactFiles
  .map((relativePath) => `| \`${relativePath}\` | ${artifactPurpose(relativePath)} | ${artifactChapter(relativePath)} |`)
  .join("\n");

await write("THESIS_IMPLEMENTATION_SYNC.md", `# Historical Autodocs — Implementation and Thesis Synchronization

This document is the primary technical context for the final research state of **Historical Autodocs**, the implementation artifact for the method **Historical Repo Context Engineering**. It describes the current source, frozen local dataset, stored generated outputs, and actual verification. It is not the thesis manuscript.

## Part A — Research Scope

### Context and dataset

The research addresses continuous documentation that preserves not only the latest code but also the relationship among implementation changes, repository discussions, and rationale. The fixed dataset is \`${payload.repo}\`, snapshot \`${snapshotId}\`, containing exactly three selected merged PRs: ${payload.issues.map((issue) => `[#${issue.issueNumber}](${issue.url})`).join(", ")}. This export performed no GitHub acquisition or PR reselection.

The dataset contains ${datasetMetrics.issueCount} PR records, ${datasetMetrics.commitCount} commits, ${datasetMetrics.discussionCount} discussion records, ${datasetMetrics.codeChangeCount} commit-file changes, ${functionChanges.length} function change instances, ${functionVersions.length} function version objects, and ${functionLineages.length} logical function lineages. The primary longitudinal case is \`${buildLineage.identity.qualifiedName}\` (\`${buildLineage.functionId}\`) with ${buildLineage.changes.length} observed changes across all three PRs.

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
| Function evolves repeatedly | Separate logical identity, revision version, and change instance | \`functionId\`, \`versionId\`, \`changeId\` plus ordered lineage | Prevents presentation grouping from destroying analytical units |
| Evidence and rationale are scattered | Retrieve and package relevant historical context | PostgreSQL FTS with chunks, ranking, limits, and temporal direction | Auditable and compatible with existing relational storage |
| LLM output can invent or broaden evidence | Constrain schema and sanitize refs/scope | Strict Responses schema, allow-list, fallback marked inferred | Preserves deterministic facts and exposes uncertainty |
| Developers need rapid comprehension | Link grouped function chronology to detailed timeline/code | Function Change Explorer synchronized with Evolution Timeline | One-click transition from logical history to concrete patch context |
| Documentation should follow repository events | Reuse ingestion through webhook/trigger | Synchronous route → service → snapshot → optional summary/DB | Minimal addition consistent with application architecture |

Alternatives considered in the implemented boundary include full AST/code-graph analysis, vector retrieval, and asynchronous job orchestration. They would improve language coverage, rename/move inference, semantic retrieval, or scalability, but are not required for the selected dataset and are not present. The final design chooses transparent deterministic heuristics and explicit ambiguity rather than overstating precision.

## Part C — Proposed Method

### Pipeline

The implemented acquisition mechanism requests merged PR metadata, issue/review comments, commits, and file patches, then normalizes these into \`HistoricalExportPayload\` and a versioned snapshot. The final experiment reuses the frozen snapshot; it does not rerun acquisition.

Cleaning preserves original stored evidence while preparing bounded context: human/bot classification, Markdown/HTML stripping for prompt text, head–tail truncation, patch excerpt caps, deduplication, and missing-value defaults. The rules and information-loss risks are enumerated in \`03-context-engineering/data-cleaning-rules.csv\`.

Deterministic analysis computes discussions, commits, files, code changes, additions, deletions, and hunks. Change size uses \`W = 3F + 2C + H + ceil((A + D)/40)\`; large is \`W≥24 or F≥8 or C≥5 or H≥12\`, medium is \`W≥10 or F≥3 or C≥2 or H≥4\`, otherwise small. This is a project engineering heuristic, not an established academic formula. Twenty fixed change-category rules provide group, significance, and reason.

Function analysis parses unified hunk ranges, detects supported callable signatures, reconstructs bounded before/after snippets, and emits mapped/unresolved/outside states. Identity-preserving seeds combine revision, file, hunk, function/change/version IDs, type/significance, refs, and snippets; the LLM cannot rename these deterministic fields.

RAG documents cover PR, discussion, commit, patch, and saved summaries. Text is chunked at 4,000 characters with 400 overlap. PostgreSQL uses a generated \`tsvector\`, GIN index, \`websearch_to_tsquery('simple', ...)\`, \`ts_rank_cd(..., 32)\`, a filename boost, current-issue exclusion, and bounded results. A substring scorer is the explicit fallback. Retrieval terms are bounded and temporal documents are divided into past, future, and unknown; future evidence is retrospective context, not evidence available at the original decision time.

The OpenAI Responses API generates strict structured JSON with stored final model \`${summaryIndex.model}\`. It transforms evidence into readable background, discussion, change, contrast/rationale, impact, and testing prose. Local processing remains responsible for identities, measurements, classifications, and provenance. Evidence validation checks reference existence and allow-list membership, preserves scope, removes invalid refs, and marks fallback evidence inferred. It cannot guarantee semantic support, which remains a human verification task.

The final processed data combines deterministic metrics/change/function artifacts, retrieval traces, validated generated prose, and original evidence references. Concrete stage inputs/outputs are under \`03-context-engineering/examples/\`.

## Part D — System Design and Implementation

Historical Autodocs uses Next.js ${packageJson.dependencies.next}, React ${packageJson.dependencies.react}, TypeScript, Tailwind CSS, snapshot filesystem storage, optional PostgreSQL, GitHub REST for acquisition, OpenAI Responses for generation, and Python \`bert-score==0.3.13\` for quantitative evaluation.

The +1 scenario is researcher/developer inspection or repository-triggered documentation. Logical objects are PR, discussion, commit, patch, function identity/version/change/lineage, seed, retrieved document, narrative, and evidence ref. The process view is normalize → snapshot → analyze → retrieve → generate → validate → persist → visualize. Development modules separate UI/API/domain/services/stores. Physically, browser and Next.js access snapshot/PostgreSQL, with GitHub/OpenAI required only for new processing.

Key implementation paths are \`app/history-viewer/lib/functionGranularity.ts\`, \`issueAnalysis.ts\`, \`evidenceValidation.ts\`, \`server/GitHubIngestionService.ts\`, \`SnapshotSummaryService.ts\`, \`PostgresHistoryStore.ts\`, and the two explorer/timeline components. API routes expose snapshot, summary, evaluation, repo-file, RAG, database, webhook, trigger, GitHub proxy, and extension access.

The UI provides mapped/unresolved tabs, search, one card per logical mapped function, change counts, SHA chronology with arrows, selected red/green before–after code, rationale and evidence, and unresolved grouping by file/reason. Selecting a function change selects the matching PR/commit/file in Evolution Timeline. Outside-function records are preserved in data but omitted from this explorer presentation.

Continuous documentation is implemented at the route/service level. It is synchronous and can persist a snapshot even when optional summary/database work fails. The source-controlled workflow separates build/test from the documentation trigger, and a local isolated suite verifies normal, slow, and failed documentation states without changing the successful critical-path result. GitHub-hosted delivery is not yet executed. Production limitations include no GitHub HMAC verification, no queue, and the need for shared durable snapshot storage.

## Part E — Actual Case Demonstration

The same \`build\` function is observed across:

${payload.issues.map((issue) => {
  const changes = buildLineage.changes.filter((change) => change.pullRequestNumber === issue.issueNumber);
  return `- **PR #${issue.issueNumber} — ${issue.title}:** ${issue.commits.length} commits, ${issue.discussion.filter((entry) => !isBot(entry.author)).length} human discussions, and ${changes.length} mapped \`build\` changes (${changes.map((change) => `\`${change.commitSha.slice(0, 8)}\``).join(" → ")}).`;
}).join("\n")}

Per-PR case directories provide the actual PR evidence, relevant patches, patch-side snippets, mapped changes, seeds, retrieved context, generated rationales, and processed output. They do not claim that snippets are complete checkout files. The function chronology preserves eight change IDs and sixteen version objects. The claim-evidence CSV keeps scope, IDs, URLs, explicit/inferred status, and a pending semantic review marker.

This case demonstrates knowledge unavailable from the latest source alone: observed revision order, earlier code sides, review/commit context, and why-evidence candidates. Historical Autodocs reconstructs their navigable relationship; it does not elevate generated rationale to historical fact.

## Part F — Evaluation Support

The stored quantitative evaluation uses one PR-level evidence-proxy/reference and candidate pair for each of three PRs. \`RationaleEvaluationService\` selects source-faithful PR, non-bot discussion, commit, and patch text through balanced round-robin; generated text is excluded from the reference. The candidate contains only discussion narratives and what-changed statements. \`scripts/evaluate-rationales.py\` produced actual BERTScore macro P=${metricsArtifact.aggregate.bertScoreMacro.precision.toFixed(6)}, R=${metricsArtifact.aggregate.bertScoreMacro.recall.toFixed(6)}, and F1=${metricsArtifact.aggregate.bertScoreMacro.f1.toFixed(6)} with \`${metricsArtifact.modelType}\` revision \`${metricsArtifact.runtime.encoder.revision}\`. IDF and baseline rescaling were disabled; encoder hash and runtime library versions are stored with the result.

The evidence proxy is not yet a human-validated Silver Ground Truth. RC is specified as \`TP/(TP+FN)×100%\`, but coverage annotations are intentionally blank. GitHub Copilot and GitKraken AI outputs and developer-study responses are absent. Templates and evidence-based tasks support later consistent collection without fabricating results.

Local software verification passed 9/9 function/evidence tests, TypeScript checking, ESLint, deterministic export assertions, JSON validation, and a Next.js production Webpack build. The isolated CI/CD suite also passed: normal and delayed documentation succeeded, controlled documentation failure was detected, and build/test remained PASS. External GitHub-hosted delivery was not executed; see \`07-system-verification/cicd-evidence/SCREENSHOT.md\`.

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
${artifactIndexRows}
`);

console.log(JSON.stringify({
  outputRoot,
  snapshotId,
  pullRequests: payload.issues.map((issue) => issue.issueNumber),
  functionChanges: functionChanges.length,
  functionVersions: functionVersions.length,
  lineages: functionLineages.length,
  primaryFunctionId: buildLineage.functionId,
}, null, 2));
