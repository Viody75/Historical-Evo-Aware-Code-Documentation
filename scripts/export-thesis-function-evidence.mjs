import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import {
  buildFunctionLineages,
  identifyFunctionChanges,
} from "../app/history-viewer/lib/functionGranularity.ts";
import {
  calculateIssueMetrics,
  classifyChangeSize,
  inferChangeContrastSeeds,
} from "../app/history-viewer/lib/issueAnalysis.ts";

const projectRoot = process.cwd();
const snapshotId = "vercel-next-js-2026-11-10T08-05-29-044Z";
const snapshotRoot = path.join(projectRoot, "storage", "history-snapshots", snapshotId);
const outputRoot = path.join(projectRoot, "thesis-revision-sync");
const issueNumber = 95065;

async function readJson(filePath) {
  return JSON.parse(await readFile(filePath, "utf8"));
}

async function writeJson(relativePath, value) {
  const target = path.join(outputRoot, relativePath);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

async function writeText(relativePath, value) {
  const target = path.join(outputRoot, relativePath);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, value.endsWith("\n") ? value : `${value}\n`, "utf8");
}

const payload = await readJson(path.join(snapshotRoot, "history", "history.json"));
const summaryIndex = await readJson(
  path.join(snapshotRoot, "history", "summary", "index.json"),
);
const issue = payload.issues.find((entry) => entry.issueNumber === issueNumber);
const preRevisionSummary = summaryIndex.issues.find(
  (entry) => entry.issueNumber === issueNumber,
);
const preRevisionMarkdown = await readFile(
  path.join(snapshotRoot, "history", "summary", `issue-${issueNumber}.md`),
  "utf8",
);

if (!issue || !preRevisionSummary) {
  throw new Error(`PR #${issueNumber} is missing from snapshot ${snapshotId}`);
}

const generatedAt = new Date().toISOString();
const functionChanges = identifyFunctionChanges(issue, payload.repo);
const functionLineages = buildFunctionLineages(payload.issues, payload.repo);
const seeds = inferChangeContrastSeeds(issue, payload.repo);
const metrics = calculateIssueMetrics(issue);
const changeSize = classifyChangeSize(metrics);
const statusCounts = functionChanges.reduce((counts, change) => {
  counts[change.mappingStatus] = (counts[change.mappingStatus] || 0) + 1;
  return counts;
}, {});
const actualMetadata = {
  artifactType: "actual_system_output",
  generatedAt,
  generator: "scripts/export-thesis-function-evidence.mjs",
  sourceSnapshotId: snapshotId,
  repository: payload.repo,
  pullRequestNumber: issueNumber,
};

await writeJson("02-function-granularity/function-change-instances.json", {
  artifactMetadata: actualMetadata,
  mappingSummary: {
    total: functionChanges.length,
    ...statusCounts,
  },
  instances: functionChanges,
});

const mappedExample = functionChanges.filter(
  (change) => change.functionName === "item_code_and_ids",
);
const mappedExampleLineage = functionLineages.find(
  (lineage) => lineage.functionId === mappedExample[0]?.functionId,
);
await writeJson("02-function-granularity/function-history-example.json", {
  artifactMetadata: actualMetadata,
  scopeNote:
    "Actual lineage record sharing the stable logical ID based on repository, file path, and function name.",
  logicalFunctionId: mappedExample[0]?.functionId || null,
  lineage: mappedExampleLineage || null,
});
await writeJson("02-function-granularity/function-lineages.json", {
  artifactMetadata: actualMetadata,
  scopeNote:
    "Actual cross-PR lineage groups for mapped functions in all PRs contained by the selected snapshot. Rename and move inference are intentionally excluded.",
  lineageCount: functionLineages.length,
  crossPullRequestLineageCount: functionLineages.filter(
    (lineage) => lineage.pullRequestNumbers.length > 1,
  ).length,
  lineages: functionLineages,
});

await writeJson("03-context-engineering/normalized-historical-data.json", {
  artifactMetadata: actualMetadata,
  repo: payload.repo,
  fetchedAt: payload.fetchedAt,
  issue,
});
await writeJson("03-context-engineering/deterministic-metrics.json", {
  artifactMetadata: actualMetadata,
  metrics,
  changeSize,
  functionMapping: {
    total: functionChanges.length,
    ...statusCounts,
  },
});
await writeJson("03-context-engineering/generated-seed.json", {
  artifactMetadata: actualMetadata,
  note: "Seeds are deterministic and retain per-hunk/function identity; they are not LLM narratives.",
  seeds,
});
await writeJson("03-context-engineering/retrieved-context.json", {
  artifactMetadata: {
    ...actualMetadata,
    artifactType: "actual_pre_revision_retrieval_trace",
    generatedAt: preRevisionSummary.generatedAt,
  },
  retrievalContext: preRevisionSummary.retrievalContext || null,
});
await writeJson("03-context-engineering/prompt-context-example.json", {
  artifactMetadata: {
    ...actualMetadata,
    artifactType: "reconstructed_post_revision_context_preview",
  },
  warning:
    "This redacted preview was reconstructed from actual deterministic output; it is not claimed as an API request log.",
  context: {
    issueNumber: issue.issueNumber,
    title: issue.title,
    metrics,
    functionChangeInstances: functionChanges,
    changeContrastSeeds: seeds,
    retrievedEvolutionContext: preRevisionSummary.retrievalContext || null,
  },
});
await writeJson("03-context-engineering/processed-historical-data.json", {
  artifactMetadata: {
    ...actualMetadata,
    artifactType: "provenance_separated_composite",
  },
  deterministicPostRevision: {
    metrics,
    changeSize,
    functionChangeInstances: functionChanges,
    changeContrastSeeds: seeds,
  },
  llmPreRevision: preRevisionSummary,
  warning:
    "The LLM section predates the function-granularity implementation and is not represented as newly regenerated output.",
});

await writeJson("04-real-case-study/case-metadata.json", {
  artifactMetadata: actualMetadata,
  publicUrl: issue.url,
  title: issue.title,
  fetchedAt: payload.fetchedAt,
  commits: issue.commits.map((commit) => ({
    sha: commit.sha,
    message: commit.message,
    committedAt: commit.committedAt,
    changedFileCount: commit.codeChanges.length,
  })),
  discussionCount: issue.discussion.length,
  metrics,
  changeSize,
});
await writeJson("04-real-case-study/actual-input.json", {
  artifactMetadata: actualMetadata,
  issue,
});
await writeJson("04-real-case-study/actual-revision-analysis.json", {
  artifactMetadata: actualMetadata,
  functionChanges,
  seeds,
});
await writeJson("04-real-case-study/pre-revision-llm-output.json", {
  artifactMetadata: {
    ...actualMetadata,
    artifactType: "actual_pre_revision_llm_output",
    generatedAt: preRevisionSummary.generatedAt,
  },
  warning:
    "This is preserved historical output. It was not regenerated after the code revision.",
  summary: preRevisionSummary,
});
await writeJson("04-real-case-study/history.json", {
  artifactMetadata: actualMetadata,
  repo: payload.repo,
  fetchedAt: payload.fetchedAt,
  issue,
});
await writeJson("04-real-case-study/historical-discussion.json", {
  artifactMetadata: actualMetadata,
  discussion: issue.discussion,
});
await writeJson("04-real-case-study/source-evidence.json", {
  artifactMetadata: actualMetadata,
  pullRequest: {
    ref: `issue:${issue.issueNumber}`,
    url: issue.url,
    summary: issue.summary,
  },
  discussion: issue.discussion.map((entry) => ({
    ref: `${entry.type}:${entry.id}`,
    author: entry.author,
    createdAt: entry.createdAt,
    url: entry.url || null,
    body: entry.body,
  })),
  commits: issue.commits.map((commit) => ({
    ref: `commit:${commit.sha}`,
    sha: commit.sha,
    message: commit.message,
    url: commit.url,
    patches: commit.codeChanges.map((change) => ({
      ref: `patch:${commit.sha}:${change.filename}`,
      filename: change.filename,
    })),
  })),
});
await writeJson("04-real-case-study/function-change-mapping.json", {
  artifactMetadata: actualMetadata,
  mappingSummary: { total: functionChanges.length, ...statusCounts },
  instances: functionChanges,
  relatedLineages: functionLineages.filter((lineage) =>
    functionChanges.some((change) => change.functionId === lineage.functionId),
  ),
});
await writeJson("04-real-case-study/generated-seed.json", {
  artifactMetadata: actualMetadata,
  seeds,
});
await writeJson("04-real-case-study/retrieved-context.json", {
  artifactMetadata: {
    ...actualMetadata,
    artifactType: "actual_pre_revision_retrieval_trace",
  },
  retrievalContext: preRevisionSummary.retrievalContext || null,
});
await writeJson("04-real-case-study/generated-rationale.json", {
  artifactMetadata: {
    ...actualMetadata,
    artifactType: "actual_pre_revision_llm_output",
    generatedAt: preRevisionSummary.generatedAt,
  },
  whatChanged: preRevisionSummary.whatChanged,
  changeContrast: preRevisionSummary.changeContrast,
  warning:
    "Actual stored LLM output from before the function-granularity revision; retained for provenance and not reclassified as post-revision output.",
});
await writeJson("04-real-case-study/processed-historical-data.json", {
  artifactMetadata: {
    ...actualMetadata,
    artifactType: "provenance_separated_composite",
  },
  deterministicPostRevision: {
    metrics,
    changeSize,
    functionChanges,
    seeds,
  },
  llmPreRevision: preRevisionSummary,
});

const primaryFunctionChange = mappedExample[0];
if (primaryFunctionChange) {
  await writeText(
    "04-real-case-study/before/item_code_and_ids.rs.txt",
    [
      "// Actual patch excerpt: before side (not a complete source file).",
      `// ${primaryFunctionChange.evidenceRefs[1]}`,
      primaryFunctionChange.beforeSnippet,
    ].join("\n"),
  );
  await writeText(
    "04-real-case-study/after/item_code_and_ids.rs.txt",
    [
      "// Actual patch excerpt: after side (not a complete source file).",
      `// ${primaryFunctionChange.evidenceRefs[1]}`,
      primaryFunctionChange.afterSnippet,
    ].join("\n"),
  );
}

const primaryCommit = issue.commits.find((commit) =>
  commit.codeChanges.some((change) =>
    change.filename.endsWith("chunk/code_and_ids.rs"),
  ),
);
const primaryPatch = primaryCommit?.codeChanges.find((change) =>
  change.filename.endsWith("chunk/code_and_ids.rs"),
);
if (primaryCommit && primaryPatch) {
  await writeText(
    "04-real-case-study/relevant-changes.diff",
    [
      `# Actual patch excerpt from commit ${primaryCommit.sha}`,
      `# File: ${primaryPatch.filename}`,
      primaryPatch.patch,
    ].join("\n"),
  );
}

await writeText(
  "04-real-case-study/documentation-output.md",
  [
    "> Provenance: actual stored LLM-generated documentation from before this revision. It has not been regenerated or silently overwritten.",
    "",
    preRevisionMarkdown,
  ].join("\n"),
);

console.log(
  JSON.stringify(
    {
      snapshotId,
      issueNumber,
      functionChanges: functionChanges.length,
      statusCounts,
      seeds: seeds.length,
      outputRoot,
    },
    null,
    2,
  ),
);
