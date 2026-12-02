import { readFile } from "node:fs/promises";
import path from "node:path";

import {
  calculateIssueMetrics,
  classifyChangeSize,
  inferChangeContrastSeeds,
} from "@/app/history-viewer/lib/issueAnalysis";
import {
  buildFunctionLineages,
  identifyFunctionChanges,
} from "@/app/history-viewer/lib/functionGranularity";
import {
  buildAllowedOriginalEvidenceRefs,
  findCandidateDiscussionEvidence,
  sanitizeOriginalRationaleEvidence,
} from "@/app/history-viewer/lib/evidenceValidation";
import { createHistoryTree } from "@/app/history-viewer/lib/historyTree";
import {
  renderIssueSummaryMarkdown,
  resolveCommitIdsForIssue,
} from "@/app/history-viewer/lib/historySummary";
import {
  CHANGE_CONTRAST_SYSTEM_INSTRUCTIONS,
  SUMMARY_SYSTEM_INSTRUCTIONS,
} from "@/app/history-viewer/lib/summaryPrompt";
import { PostgresHistoryStore } from "@/app/history-viewer/server/PostgresHistoryStore";
import type {
  GeneratedIssueSummary,
  HistoricalDiscussionEntry,
  HistoricalExportPayload,
  HistoricalIssueEntry,
  RagRetrievedDocument,
  SnapshotAstArtifact,
  SummaryRetrievalContext,
  SummaryTemporalDirection,
  SummaryChangeContrastEntry,
  SummaryChangeContrastSeed,
  SnapshotSummaryIndex,
} from "@/app/history-viewer/types";

const SUMMARY_MODEL = "gpt-5-mini";
const DISCUSSION_EXCERPT_LENGTH = 2_000;
const PATCH_EXCERPT_LENGTH = 6_000;
const PATCH_EXCERPT_LINES = 120;
const TOTAL_PATCH_BUDGET = 60_000;
const TEMPORAL_CONTEXT_DOCUMENT_LIMIT = 8;
const TEMPORAL_CONTEXT_DIRECTION_LIMIT = 4;
const TEMPORAL_CONTEXT_DOCUMENT_LENGTH = 2_500;
const TOTAL_TEMPORAL_CONTEXT_BUDGET = 18_000;
const CHANGE_CONTRAST_BATCH_SIZE = 8;
const TEMPLATE_PATH = path.join(
  process.cwd(),
  "docs",
  "pr-sum-standard",
  "template.txt",
);

type GeneratedChangeContrastNarrative = {
  changeId: string;
  before: string;
  after: string;
  rationale: string;
  rationaleEvidenceRefs: string[];
  rationaleEvidenceSource: NonNullable<
    SummaryChangeContrastEntry["rationaleEvidenceSource"]
  >;
  rationaleEvidenceScope: NonNullable<
    SummaryChangeContrastEntry["rationaleEvidenceScope"]
  >;
};

type GeneratedSummaryShape = {
  relatedIssue: string | null;
  background: string;
  discussionNarratives: Array<{
    narrative: string;
    outcome: string;
    evidenceRefs: string[];
    relatedCommitIds: string[];
  }>;
  whatChanged: GeneratedIssueSummary["whatChanged"];
  changeContrast: GeneratedChangeContrastNarrative[];
  impact: GeneratedIssueSummary["impact"];
  testingVerification: string[];
  retrospectiveOutcomes: Array<{
    outcome: string;
    evidenceRefs: string[];
  }>;
  notes: string[];
};

type TemporalContextDocument = RagRetrievedDocument & {
  sourceAt: string | null;
  temporalDirection: SummaryTemporalDirection;
};

type TemporalContextPack = {
  query: string;
  targetAt: string | null;
  retrievalMethod: SummaryRetrievalContext["retrievalMethod"];
  documents: TemporalContextDocument[];
};

type ResponsesApiPayload = {
  error?: { message?: string };
  output?: Array<{
    type?: string;
    content?: Array<{
      type?: string;
      text?: string;
    }>;
  }>;
};

function stripMarkdown(value: string) {
  return value
    .replace(/```(?:\w+)?\n?([\s\S]*?)```/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/!\[([^\]]*)]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/[#>*_-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function isLikelyBotComment(entry: HistoricalDiscussionEntry) {
  const author = entry.author.toLowerCase();
  return author.includes("[bot]") || author.endsWith("bot");
}

function truncateText(value: string, maxLength: number) {
  if (value.length <= maxLength) {
    return value;
  }

  return `${value.slice(0, maxLength - 3)}...`;
}

function truncateDiscussion(value: string) {
  if (value.length <= DISCUSSION_EXCERPT_LENGTH) {
    return value;
  }

  const omissionMarker = " ... [middle omitted] ... ";
  const availableLength = DISCUSSION_EXCERPT_LENGTH - omissionMarker.length;
  const headLength = Math.floor(availableLength * 0.75);
  const tailLength = availableLength - headLength;

  return `${value.slice(0, headLength)}${omissionMarker}${value.slice(-tailLength)}`;
}

function summarizeDiscussion(issue: HistoricalIssueEntry) {
  return issue.discussion
    .filter((entry) => !isLikelyBotComment(entry))
    .map((entry) => ({
      discussionRef: `${entry.type}:${entry.id}`,
      discussionId: entry.id,
      discussionType: entry.type,
      author: entry.author,
      createdAt: entry.createdAt,
      path: entry.path,
      commitSha: entry.commitSha,
      originalCommitSha: entry.originalCommitSha,
      diffHunk: entry.diffHunk
        ? truncateText(entry.diffHunk, 1_000)
        : undefined,
      line: entry.line,
      originalLine: entry.originalLine,
      body: truncateDiscussion(stripMarkdown(entry.body)),
    }));
}

function sanitizeDiscussionNarratives(
  rows: GeneratedSummaryShape["discussionNarratives"],
  issue: HistoricalIssueEntry,
): GeneratedIssueSummary["discussionNarratives"] {
  const discussionByRef = new Map<string, HistoricalDiscussionEntry>(
    issue.discussion
      .filter((entry) => !isLikelyBotComment(entry))
      .map((entry) => [`${entry.type}:${entry.id}`, entry] as const),
  );

  return rows.flatMap((row) => {
    const evidenceRefs = [
      ...new Set(
        row.evidenceRefs.filter((evidenceRef) =>
          discussionByRef.has(evidenceRef),
        ),
      ),
    ];
    const narrative = row.narrative.trim();

    if (!narrative || evidenceRefs.length === 0) {
      return [];
    }

    const participants = [
      ...new Set(
        evidenceRefs.flatMap((evidenceRef) => {
          const author = discussionByRef.get(evidenceRef)?.author;
          return author ? [author] : [];
        }),
      ),
    ];

    return [
      {
        narrative,
        outcome:
          row.outcome.trim() || "No explicit resolution was recorded.",
        participants,
        evidenceRefs,
        relatedCommitIds: resolveCommitIdsForIssue(
          issue,
          row.relatedCommitIds,
        ),
      },
    ];
  });
}

const SIGNIFICANCE_PRIORITY = {
  Crucial: 4,
  Medium: 3,
  Low: 2,
  None: 1,
} as const;

function buildPatchExcerpt(patch: string, availableCharacters: number) {
  const maxLength = Math.min(PATCH_EXCERPT_LENGTH, availableCharacters);
  if (maxLength < 4) {
    return "";
  }

  return truncateText(
    patch.split("\n").slice(0, PATCH_EXCERPT_LINES).join("\n"),
    maxLength,
  );
}

function summarizeCommits(
  issue: HistoricalIssueEntry,
  seeds: SummaryChangeContrastSeed[],
) {
  let remainingPatchBudget = TOTAL_PATCH_BUDGET;
  const classificationsByPatch = new Map<
    string,
    Array<Pick<SummaryChangeContrastSeed, "change" | "significance">>
  >();

  for (const seed of seeds) {
    for (const evidenceRef of seed.evidenceRefs) {
      const classifications = classificationsByPatch.get(evidenceRef) || [];
      classifications.push({
        change: seed.change,
        significance: seed.significance,
      });
      classificationsByPatch.set(evidenceRef, classifications);
    }
  }

  const patchExcerpts = new Map<string, string>();
  const patchCandidates = issue.commits.flatMap((commit) =>
    commit.codeChanges.map((change, sourceIndex) => {
      const patchRef = `patch:${commit.sha}:${change.filename}`;
      const classifications = classificationsByPatch.get(patchRef) || [];
      const priority = classifications.reduce(
        (highest, classification) =>
          Math.max(highest, SIGNIFICANCE_PRIORITY[classification.significance]),
        0,
      );

      return { change, sourceIndex, patchRef, priority };
    }),
  );

  patchCandidates
    .sort(
      (left, right) =>
        right.priority - left.priority || left.sourceIndex - right.sourceIndex,
    )
    .forEach(({ change, patchRef }) => {
      const excerpt = buildPatchExcerpt(change.patch, remainingPatchBudget);
      patchExcerpts.set(patchRef, excerpt);
      remainingPatchBudget -= excerpt.length;
    });

  return issue.commits.map((commit) => {
    const files = commit.codeChanges.map((change) => {
      const patchRef = `patch:${commit.sha}:${change.filename}`;
      const classifications = classificationsByPatch.get(patchRef) || [];
      const patchExcerpt = patchExcerpts.get(patchRef) || "";

      return {
        filename: change.filename,
        patchRef,
        classifications,
        patchExcerpt,
        patchTruncated: patchExcerpt.length < change.patch.length,
      };
    });

    return {
      sha: commit.sha,
      shortSha: commit.sha.slice(0, 7),
      commitRef: `commit:${commit.sha}`,
      message: commit.message,
      author: commit.author,
      committedAt: commit.committedAt,
      files,
    };
  });
}

function buildTemporalPromptDocuments(documents: TemporalContextDocument[]) {
  let remainingCharacters = TOTAL_TEMPORAL_CONTEXT_BUDGET;

  return documents.flatMap((document) => {
    if (remainingCharacters <= 0) {
      return [];
    }

    const content = truncateText(
      document.content,
      Math.min(TEMPORAL_CONTEXT_DOCUMENT_LENGTH, remainingCharacters),
    );
    remainingCharacters -= content.length;

    return {
      documentId: document.id,
      kind: document.kind,
      issueNumber: document.issueNumber,
      commitSha: document.commitSha,
      filename: document.filename,
      title: document.title,
      sourceAt: document.sourceAt,
      temporalDirection: document.temporalDirection,
      evidenceRefs: document.evidenceRefs,
      content,
    };
  });
}

function serializeChangeContrastSeed(
  issue: HistoricalIssueEntry,
  seed: SummaryChangeContrastSeed,
  index: number,
) {
  return {
    index,
    changeId: seed.changeId,
    functionId: seed.functionId,
    beforeVersionId: seed.beforeVersionId,
    afterVersionId: seed.afterVersionId,
    functionName: seed.functionName,
    functionSignature: seed.functionSignature,
    functionKind: seed.functionKind,
    mappingStatus: seed.mappingStatus,
    confidence: seed.confidence,
    detectionMethod: seed.detectionMethod,
    affectedFile: seed.affectedFile,
    affectedHunks: seed.affectedHunks,
    evidenceScope: seed.evidenceScope,
    beforeSnippet: seed.beforeSnippet,
    afterSnippet: seed.afterSnippet,
    candidateDiscussionEvidence: findCandidateDiscussionEvidence(issue, seed),
    change: seed.change,
    significance: seed.significance,
    group: seed.group,
    reason: seed.reason,
    relatedCommitIds: seed.relatedCommitIds,
    implementationEvidenceRefs: seed.evidenceRefs,
    implementationEvidenceSource: seed.evidenceSource,
  };
}

function buildPromptInput(
  issue: HistoricalIssueEntry,
  temporalContext: TemporalContextPack,
  repository: string,
  providedChangeContrastSeeds?: SummaryChangeContrastSeed[],
) {
  const metrics = calculateIssueMetrics(issue);
  const changeContrastSeeds =
    providedChangeContrastSeeds ?? inferChangeContrastSeeds(issue, repository);
  const functionChangeInstances = identifyFunctionChanges(issue, repository);

  return {
    issueNumber: issue.issueNumber,
    title: issue.title,
    issueUrl: issue.url,
    temporalRole: "current",
    temporalAnchorAt: temporalContext.targetAt,
    summary: truncateText(stripMarkdown(issue.summary || ""), 2000),
    metrics,
    functionChangeInstances,
    changeContrastSeeds: changeContrastSeeds.map((seed, index) =>
      serializeChangeContrastSeed(issue, seed, index),
    ),
    discussion: summarizeDiscussion(issue),
    commits: summarizeCommits(issue, changeContrastSeeds),
    retrievedEvolutionContext: {
      query: temporalContext.query,
      retrievalMethod: temporalContext.retrievalMethod,
      documents: buildTemporalPromptDocuments(temporalContext.documents),
    },
  };
}

function createIssueSourceFingerprint(
  issue: HistoricalIssueEntry,
  temporalContext: TemporalContextPack,
) {
  return JSON.stringify({
    summarySchemaVersion: 7,
    issueNumber: issue.issueNumber,
    title: issue.title,
    summary: issue.summary || "",
    discussion: issue.discussion.map((entry) => ({
      id: entry.id,
      type: entry.type,
      createdAt: entry.createdAt,
      body: entry.body,
    })),
    commits: issue.commits.map((commit) => ({
      sha: commit.sha,
      message: commit.message,
      committedAt: commit.committedAt,
      changes: commit.codeChanges.map((change) => ({
        filename: change.filename,
        patch: change.patch,
      })),
    })),
    retrievedEvolutionContext: temporalContext.documents.map((document) => ({
      kind: document.kind,
      issueNumber: document.issueNumber,
      commitSha: document.commitSha,
      filename: document.filename,
      title: document.title,
      content: document.content,
      evidenceRefs: document.evidenceRefs,
      sourceAt: document.sourceAt,
      temporalDirection: document.temporalDirection,
    })),
  });
}

function getIssueLastCommitAt(issue: HistoricalIssueEntry) {
  const commitTimes = issue.commits
    .map((commit) => new Date(commit.committedAt).getTime())
    .filter((time) => Number.isFinite(time));

  if (commitTimes.length === 0) {
    return null;
  }

  return new Date(Math.max(...commitTimes)).toISOString();
}

function getIssueTemporalAnchor(issue: HistoricalIssueEntry) {
  return getIssueLastCommitAt(issue) || issue.createdAt || null;
}

const RETRIEVAL_STOP_WORDS = new Set([
  "about",
  "after",
  "before",
  "change",
  "changes",
  "from",
  "into",
  "pull",
  "request",
  "that",
  "this",
  "with",
  "yang",
  "untuk",
  "dari",
  "pada",
]);

function buildTemporalRetrievalQuery(issue: HistoricalIssueEntry) {
  const filenames = issue.commits.flatMap((commit) =>
    commit.codeChanges.map((change) => change.filename),
  );
  const sourceText = [
    ...filenames,
    issue.title,
    issue.summary || "",
    ...issue.commits.map((commit) => commit.message.split("\n")[0]),
  ].join(" ");
  const terms = [
    ...new Set(
      (sourceText.toLocaleLowerCase().match(/[\p{L}\p{N}_./-]{3,}/gu) || [])
        .map((term) => term.replace(/^[-./]+|[-./]+$/g, ""))
        .filter(
          (term) => term.length >= 3 && !RETRIEVAL_STOP_WORDS.has(term),
        ),
    ),
  ].slice(0, 18);

  return {
    filenames,
    query:
      terms.length > 0
        ? terms.map((term) => `"${term}"`).join(" OR ")
        : `"${issue.title.replaceAll('"', "").slice(0, 120)}"`,
  };
}

function getDocumentSourceAt(document: RagRetrievedDocument) {
  for (const key of [
    "sourceLastCommitAt",
    "committedAt",
    "createdAt",
    "generatedAt",
  ]) {
    const value = document.metadata[key];
    if (typeof value === "string" && Number.isFinite(new Date(value).getTime())) {
      return new Date(value).toISOString();
    }
  }

  return null;
}

function getTemporalDirection(
  sourceAt: string | null,
  targetAt: string | null,
): SummaryTemporalDirection {
  if (!sourceAt || !targetAt) {
    return "unknown";
  }

  const sourceTime = new Date(sourceAt).getTime();
  const targetTime = new Date(targetAt).getTime();
  if (sourceTime < targetTime) {
    return "past";
  }
  if (sourceTime > targetTime) {
    return "future";
  }
  return "current";
}

function selectTemporalDocuments(
  documents: RagRetrievedDocument[],
  targetAt: string | null,
) {
  const annotated = documents.map((document) => {
    const sourceAt = getDocumentSourceAt(document);
    return {
      ...document,
      sourceAt,
      temporalDirection: getTemporalDirection(sourceAt, targetAt),
    } satisfies TemporalContextDocument;
  });
  const selected = new Map<string, TemporalContextDocument>();

  for (const direction of ["past", "future"] as const) {
    annotated
      .filter((document) => document.temporalDirection === direction)
      .slice(0, TEMPORAL_CONTEXT_DIRECTION_LIMIT)
      .forEach((document) => selected.set(document.id, document));
  }

  for (const document of annotated) {
    if (selected.size >= TEMPORAL_CONTEXT_DOCUMENT_LIMIT) {
      break;
    }
    selected.set(document.id, document);
  }

  return [...selected.values()]
    .sort((left, right) => right.score - left.score)
    .slice(0, TEMPORAL_CONTEXT_DOCUMENT_LIMIT);
}

function buildRetrievalContextTrace(
  context: TemporalContextPack,
): SummaryRetrievalContext {
  return {
    query: context.query,
    targetAt: context.targetAt,
    retrievalMethod: context.retrievalMethod,
    documents: context.documents.map((document) => ({
      documentId: document.id,
      kind: document.kind,
      issueNumber: document.issueNumber,
      commitSha: document.commitSha,
      filename: document.filename,
      title: document.title,
      sourceAt: document.sourceAt,
      temporalDirection: document.temporalDirection,
      evidenceRefs: document.evidenceRefs,
      score: document.score,
    })),
  };
}

function sanitizeRetrospectiveOutcomes(
  outcomes: GeneratedSummaryShape["retrospectiveOutcomes"],
  temporalContext: TemporalContextPack,
) {
  const validFutureRefs = new Set(
    temporalContext.documents
      .filter((document) => document.temporalDirection === "future")
      .flatMap((document) => document.evidenceRefs),
  );

  return outcomes.flatMap((outcome) => {
    const evidenceRefs = outcome.evidenceRefs.filter((evidenceRef) =>
      validFutureRefs.has(evidenceRef),
    );
    return evidenceRefs.length > 0 ? [{ ...outcome, evidenceRefs }] : [];
  });
}

function mergeChangeContrastEntries(input: {
  seeds: SummaryChangeContrastSeed[];
  narratives: GeneratedChangeContrastNarrative[] | undefined;
  issue: HistoricalIssueEntry;
  temporalDocuments: TemporalContextDocument[];
}) {
  const allowedRefs = buildAllowedOriginalEvidenceRefs(
    input.issue,
    input.temporalDocuments,
  );
  const narrativesByChangeId = new Map(
    (input.narratives || []).map((narrative) => [
      narrative.changeId,
      narrative,
    ]),
  );

  return input.seeds.map((seed) => {
    const narrative = seed.changeId
      ? narrativesByChangeId.get(seed.changeId)
      : undefined;
    const rationaleEvidenceRefs = (
      narrative?.rationaleEvidenceRefs || []
    ).filter((evidenceRef) => allowedRefs.has(evidenceRef));
    const hasValidatedRationaleEvidence = rationaleEvidenceRefs.length > 0;

    return {
      changeId: seed.changeId,
      functionId: seed.functionId,
      beforeVersionId: seed.beforeVersionId,
      afterVersionId: seed.afterVersionId,
      functionName: seed.functionName,
      functionSignature: seed.functionSignature,
      functionKind: seed.functionKind,
      mappingStatus: seed.mappingStatus,
      confidence: seed.confidence,
      detectionMethod: seed.detectionMethod,
      affectedFile: seed.affectedFile,
      affectedHunks: seed.affectedHunks,
      evidenceScope: seed.evidenceScope,
      beforeSnippet: seed.beforeSnippet,
      afterSnippet: seed.afterSnippet,
      change: seed.change,
      significance: seed.significance,
      group: seed.group,
      before: narrative?.before || "Before state was not described.",
      after: narrative?.after || "After state was not described.",
      rationale: narrative?.rationale || seed.reason,
      relatedCommitIds: seed.relatedCommitIds,
      evidenceRefs: seed.evidenceRefs,
      evidenceSource: seed.evidenceSource,
      rationaleEvidenceRefs: hasValidatedRationaleEvidence
        ? rationaleEvidenceRefs
        : seed.evidenceRefs,
      rationaleEvidenceSource: hasValidatedRationaleEvidence
        ? narrative?.rationaleEvidenceSource || "inferred"
        : seed.evidenceSource,
      rationaleEvidenceScope:
        narrative?.rationaleEvidenceScope ||
        (seed.mappingStatus === "unresolved"
          ? "unresolved"
          : seed.evidenceScope || "diff_hunk"),
    } satisfies SummaryChangeContrastEntry;
  });
}

function createResponseSchema() {
  return {
    type: "json_schema" as const,
    name: "pr_summary",
    strict: true,
    schema: {
      type: "object",
      additionalProperties: false,
      required: [
        "relatedIssue",
        "background",
        "discussionNarratives",
        "whatChanged",
        "changeContrast",
        "impact",
        "testingVerification",
        "retrospectiveOutcomes",
        "notes",
      ],
      properties: {
        relatedIssue: {
          anyOf: [{ type: "string" }, { type: "null" }],
        },
        background: { type: "string" },
        discussionNarratives: {
          type: "array",
          items: {
            type: "object",
            additionalProperties: false,
            required: [
              "narrative",
              "outcome",
              "evidenceRefs",
              "relatedCommitIds",
            ],
            properties: {
              narrative: { type: "string" },
              outcome: { type: "string" },
              evidenceRefs: {
                type: "array",
                items: { type: "string" },
              },
              relatedCommitIds: {
                type: "array",
                items: { type: "string" },
              },
            },
          },
        },
        whatChanged: {
          type: "array",
          items: {
            type: "object",
            additionalProperties: false,
            required: [
              "change",
              "rationale",
              "relatedCommitIds",
              "evidenceRefs",
              "evidenceSource",
            ],
            properties: {
              change: { type: "string" },
              rationale: { type: "string" },
              relatedCommitIds: {
                type: "array",
                items: { type: "string" },
              },
              evidenceRefs: {
                type: "array",
                items: { type: "string" },
              },
              evidenceSource: {
                type: "string",
                enum: [
                  "discussion",
                  "commit_message",
                  "patch_excerpt",
                  "inferred",
                ],
              },
            },
          },
        },
        changeContrast: {
          type: "array",
          items: {
            type: "object",
            additionalProperties: false,
            required: [
              "changeId",
              "before",
              "after",
              "rationale",
              "rationaleEvidenceRefs",
              "rationaleEvidenceSource",
              "rationaleEvidenceScope",
            ],
            properties: {
              changeId: { type: "string" },
              before: { type: "string" },
              after: { type: "string" },
              rationale: { type: "string" },
              rationaleEvidenceRefs: {
                type: "array",
                items: { type: "string" },
              },
              rationaleEvidenceSource: {
                type: "string",
                enum: [
                  "discussion",
                  "commit_message",
                  "patch_excerpt",
                  "inferred",
                ],
              },
              rationaleEvidenceScope: {
                type: "string",
                enum: [
                  "pull_request",
                  "commit",
                  "file",
                  "function",
                  "diff_hunk",
                  "unresolved",
                ],
              },
            },
          },
        },
        impact: {
          type: "object",
          additionalProperties: false,
          required: ["user", "system", "developer"],
          properties: {
            user: { type: "array", items: { type: "string" } },
            system: { type: "array", items: { type: "string" } },
            developer: { type: "array", items: { type: "string" } },
          },
        },
        testingVerification: {
          type: "array",
          items: { type: "string" },
        },
        retrospectiveOutcomes: {
          type: "array",
          items: {
            type: "object",
            additionalProperties: false,
            required: ["outcome", "evidenceRefs"],
            properties: {
              outcome: { type: "string" },
              evidenceRefs: {
                type: "array",
                items: { type: "string" },
              },
            },
          },
        },
        notes: {
          type: "array",
          items: { type: "string" },
        },
      },
    },
  };
}

function extractOutputText(payload: ResponsesApiPayload) {
  return (payload.output || [])
    .flatMap((item) => item.content || [])
    .filter((content) => content.type === "output_text" && content.text)
    .map((content) => content.text || "")
    .join("");
}

function createChangeContrastBatchSchema(changeIds: string[]) {
  return {
    type: "json_schema" as const,
    name: "change_contrast_batch",
    strict: true,
    schema: {
      type: "object",
      additionalProperties: false,
      required: ["changeContrast"],
      properties: {
        changeContrast: {
          type: "array",
          minItems: changeIds.length,
          maxItems: changeIds.length,
          items: {
            type: "object",
            additionalProperties: false,
            required: [
              "changeId",
              "before",
              "after",
              "rationale",
              "rationaleEvidenceRefs",
              "rationaleEvidenceSource",
              "rationaleEvidenceScope",
            ],
            properties: {
              changeId: { type: "string", enum: changeIds },
              before: { type: "string" },
              after: { type: "string" },
              rationale: { type: "string" },
              rationaleEvidenceRefs: {
                type: "array",
                items: { type: "string" },
              },
              rationaleEvidenceSource: {
                type: "string",
                enum: [
                  "discussion",
                  "commit_message",
                  "patch_excerpt",
                  "inferred",
                ],
              },
              rationaleEvidenceScope: {
                type: "string",
                enum: [
                  "pull_request",
                  "commit",
                  "file",
                  "function",
                  "diff_hunk",
                  "unresolved",
                ],
              },
            },
          },
        },
      },
    },
  };
}

function buildChangeContrastBatchInput(
  issue: HistoricalIssueEntry,
  seeds: SummaryChangeContrastSeed[],
) {
  const relevantPatchRefs = new Set(
    seeds.flatMap((seed) =>
      seed.evidenceRefs.filter((evidenceRef) =>
        evidenceRef.startsWith("patch:"),
      ),
    ),
  );
  const commits = summarizeCommits(issue, seeds).flatMap((commit) => {
    const files = commit.files.filter((file) =>
      relevantPatchRefs.has(file.patchRef),
    );
    return files.length > 0 ? [{ ...commit, files }] : [];
  });

  return {
    issueNumber: issue.issueNumber,
    title: issue.title,
    issueUrl: issue.url,
    summary: truncateText(stripMarkdown(issue.summary || ""), 2_000),
    discussion: summarizeDiscussion(issue),
    commits,
    changeContrastSeeds: seeds.map((seed, index) =>
      serializeChangeContrastSeed(issue, seed, index),
    ),
  };
}

async function callOpenAiChangeContrastBatch(input: {
  apiKey: string;
  issue: HistoricalIssueEntry;
  model: string;
  seeds: SummaryChangeContrastSeed[];
}) {
  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${input.apiKey}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: input.model,
      reasoning: { effort: "low" },
      max_output_tokens: 8_000,
      text: {
        verbosity: "low",
        format: createChangeContrastBatchSchema(
          input.seeds.map((seed) => seed.changeId || ""),
        ),
      },
      input: [
        {
          role: "system",
          content: [
            {
              type: "input_text",
              text: CHANGE_CONTRAST_SYSTEM_INSTRUCTIONS.join(" "),
            },
          ],
        },
        {
          role: "user",
          content: [
            {
              type: "input_text",
              text: JSON.stringify(
                buildChangeContrastBatchInput(input.issue, input.seeds),
              ),
            },
          ],
        },
      ],
    }),
  });
  const raw = (await response
    .json()
    .catch(() => null)) as ResponsesApiPayload | null;
  if (!response.ok) {
    throw new Error(
      raw?.error?.message || "OpenAI change contrast generation failed",
    );
  }
  const outputText = raw ? extractOutputText(raw) : "";
  if (!outputText) {
    throw new Error("OpenAI did not return a change contrast batch");
  }
  let result: { changeContrast: GeneratedChangeContrastNarrative[] };
  try {
    result = JSON.parse(outputText) as {
      changeContrast: GeneratedChangeContrastNarrative[];
    };
  } catch (error) {
    throw new Error(
      `OpenAI returned invalid change contrast JSON: ${
        error instanceof Error ? error.message : "parse failed"
      }`,
    );
  }
  const expectedIds = input.seeds.map((seed) => seed.changeId);
  const actualIds = result.changeContrast.map((entry) => entry.changeId);
  if (
    actualIds.length !== expectedIds.length ||
    actualIds.some((changeId, index) => changeId !== expectedIds[index])
  ) {
    throw new Error(
      `OpenAI returned an incomplete or reordered change contrast batch (${actualIds.length}/${expectedIds.length})`,
    );
  }
  return result.changeContrast;
}

async function callOpenAiChangeContrastApi(input: {
  apiKey: string;
  issue: HistoricalIssueEntry;
  model: string;
  seeds: SummaryChangeContrastSeed[];
}) {
  const narratives: GeneratedChangeContrastNarrative[] = [];
  const generateAdaptiveBatch = async (
    seeds: SummaryChangeContrastSeed[],
  ): Promise<GeneratedChangeContrastNarrative[]> => {
    try {
      return await callOpenAiChangeContrastBatch({
        apiKey: input.apiKey,
        issue: input.issue,
        model: input.model,
        seeds,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      const canSplit =
        seeds.length > 1 &&
        (message.includes("invalid change contrast JSON") ||
          message.includes("incomplete or reordered change contrast batch") ||
          message.includes("did not return a change contrast batch"));
      if (!canSplit) {
        throw error;
      }

      const middle = Math.ceil(seeds.length / 2);
      const left = await generateAdaptiveBatch(seeds.slice(0, middle));
      const right = await generateAdaptiveBatch(seeds.slice(middle));
      return [...left, ...right];
    }
  };

  for (
    let offset = 0;
    offset < input.seeds.length;
    offset += CHANGE_CONTRAST_BATCH_SIZE
  ) {
    const seeds = input.seeds.slice(
      offset,
      offset + CHANGE_CONTRAST_BATCH_SIZE,
    );
    narratives.push(...(await generateAdaptiveBatch(seeds)));
  }
  return narratives;
}

async function callOpenAiSummaryApi(input: {
  apiKey: string;
  repository: string;
  issue: HistoricalIssueEntry;
  model: string;
  temporalContext: TemporalContextPack;
}) {
  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${input.apiKey}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: input.model,
      reasoning: {
        effort: "low",
      },
      text: {
        verbosity: "low",
        format: createResponseSchema(),
      },
      input: [
        {
          role: "system",
          content: [
            {
              type: "input_text",
              text: SUMMARY_SYSTEM_INSTRUCTIONS.join(" "),
            },
          ],
        },
        {
          role: "user",
          content: [
            {
              type: "input_text",
              text: JSON.stringify(
                buildPromptInput(
                  input.issue,
                  input.temporalContext,
                  input.repository,
                  [],
                ),
              ),
            },
          ],
        },
      ],
    }),
  });

  const raw = (await response
    .json()
    .catch(() => null)) as ResponsesApiPayload | null;

  if (!response.ok) {
    throw new Error(raw?.error?.message || "OpenAI summary generation failed");
  }

  const outputText = raw ? extractOutputText(raw) : "";
  if (!outputText) {
    throw new Error("OpenAI did not return a structured summary");
  }

  return JSON.parse(outputText) as GeneratedSummaryShape;
}

export class SnapshotSummaryService {
  constructor(
    private readonly postgresStore = new PostgresHistoryStore(),
  ) {}

  async loadTemplate() {
    return readFile(TEMPLATE_PATH, "utf8");
  }

  getDefaultModel() {
    return SUMMARY_MODEL;
  }

  private async retrieveTemporalContext(input: {
    repo: string;
    snapshotId?: string;
    issue: HistoricalIssueEntry;
  }): Promise<TemporalContextPack> {
    const retrieval = buildTemporalRetrievalQuery(input.issue);
    const targetAt = getIssueTemporalAnchor(input.issue);
    if (!input.snapshotId || !this.postgresStore.isConfigured()) {
      return {
        query: retrieval.query,
        targetAt,
        retrievalMethod: "unavailable",
        documents: [],
      };
    }

    try {
      const result = await this.postgresStore.searchRagDocuments({
        repo: input.repo,
        snapshotId: input.snapshotId,
        question: retrieval.query,
        limit: 24,
        excludeIssueNumber: input.issue.issueNumber,
        filenames: retrieval.filenames,
      });

      return {
        query: retrieval.query,
        targetAt,
        retrievalMethod: result?.retrievalMethod || "unavailable",
        documents: selectTemporalDocuments(result?.documents || [], targetAt),
      };
    } catch {
      return {
        query: retrieval.query,
        targetAt,
        retrievalMethod: "unavailable",
        documents: [],
      };
    }
  }

  private async indexGeneratedSummary(input: {
    repo: string;
    snapshotId?: string;
    summary: GeneratedIssueSummary;
  }) {
    if (!input.snapshotId || !this.postgresStore.isConfigured()) {
      return;
    }

    try {
      await this.postgresStore.indexGeneratedSummaryForRag({
        repo: input.repo,
        snapshotId: input.snapshotId,
        summary: input.summary,
      });
    } catch {
      // Summary generation remains available when optional PostgreSQL indexing
      // is temporarily unavailable.
    }
  }

  async generateArtifacts(input: {
    apiKey: string;
    payload: HistoricalExportPayload;
    snapshotId?: string;
    model?: string;
    previousIndex?: SnapshotSummaryIndex | null;
    forceRegenerate?: boolean;
  }) {
    const model = input.model?.trim() || SUMMARY_MODEL;
    const template = await this.loadTemplate();
    const generatedAt = new Date().toISOString();
    const previousIssueSummaries = new Map(
      (input.previousIndex?.issues || []).map((issue) => [
        issue.issueNumber,
        issue,
      ]),
    );

    const issueSummaries = new Map<number, GeneratedIssueSummary>();
    const chronologicalIssues = [...input.payload.issues].sort((left, right) => {
      const leftTime = new Date(getIssueTemporalAnchor(left) || 0).getTime();
      const rightTime = new Date(getIssueTemporalAnchor(right) || 0).getTime();
      return leftTime - rightTime || left.issueNumber - right.issueNumber;
    });

    for (const issue of chronologicalIssues) {
      const metrics = calculateIssueMetrics(issue);
      const changeSize = classifyChangeSize(metrics);
      const changeContrastSeeds = inferChangeContrastSeeds(
        issue,
        input.payload.repo,
      );
      const functionChangeInstances = identifyFunctionChanges(
        issue,
        input.payload.repo,
      );
      const temporalContext = await this.retrieveTemporalContext({
        repo: input.payload.repo,
        snapshotId: input.snapshotId,
        issue,
      });
      const retrievalContext = buildRetrievalContextTrace(temporalContext);
      const sourceFingerprint = createIssueSourceFingerprint(
        issue,
        temporalContext,
      );
      const sourceLastCommitAt = getIssueLastCommitAt(issue);
      const previousIssueSummary = previousIssueSummaries.get(issue.issueNumber);

      if (
        !input.forceRegenerate &&
        previousIssueSummary?.sourceFingerprint === sourceFingerprint &&
        previousIssueSummary.model === model
      ) {
        const reusedSummary = {
          ...previousIssueSummary,
          title: issue.title,
          pullRequest: `PR #${issue.issueNumber}`,
          functionChangeInstances,
          significanceFlags: changeContrastSeeds,
          changeSize,
          metrics,
          sourceLastCommitAt,
          sourceFingerprint,
          reusedFromGeneratedAt:
            previousIssueSummary.reusedFromGeneratedAt ||
            previousIssueSummary.generatedAt,
          retrievalContext,
        } satisfies GeneratedIssueSummary;
        issueSummaries.set(issue.issueNumber, reusedSummary);
        await this.indexGeneratedSummary({
          repo: input.payload.repo,
          snapshotId: input.snapshotId,
          summary: reusedSummary,
        });
        continue;
      }

      const summary = await callOpenAiSummaryApi({
        apiKey: input.apiKey,
        repository: input.payload.repo,
        issue,
        model,
        temporalContext,
      });
      const changeContrastNarratives = await callOpenAiChangeContrastApi({
        apiKey: input.apiKey,
        issue,
        model,
        seeds: changeContrastSeeds,
      });
      const changeContrast = mergeChangeContrastEntries({
        seeds: changeContrastSeeds,
        narratives: changeContrastNarratives,
        issue,
        temporalDocuments: temporalContext.documents,
      });

      const retrospectiveOutcomes = sanitizeRetrospectiveOutcomes(
        summary.retrospectiveOutcomes,
        temporalContext,
      );
      const whatChanged = sanitizeOriginalRationaleEvidence(
        summary.whatChanged,
        issue,
        temporalContext.documents,
      );
      const discussionNarratives = sanitizeDiscussionNarratives(
        summary.discussionNarratives,
        issue,
      );
      const markdownFile = `issue-${issue.issueNumber}.md`;
      const summaryWithoutMarkdown = {
        issueNumber: issue.issueNumber,
        title: issue.title,
        relatedIssue: summary.relatedIssue,
        pullRequest: `PR #${issue.issueNumber}`,
        background: summary.background,
        discussionNarratives,
        whatChanged,
        functionChangeInstances,
        significanceFlags: changeContrastSeeds,
        changeContrast,
        changeSize,
        metrics,
        impact: summary.impact,
        testingVerification: summary.testingVerification,
        retrospectiveOutcomes,
        notes: summary.notes,
        markdownFile,
        generatedAt,
        model,
        sourceLastCommitAt,
        sourceFingerprint,
        reusedFromGeneratedAt: null,
        retrievalContext,
      } satisfies Omit<GeneratedIssueSummary, "markdown">;
      const generatedSummary = {
        ...summaryWithoutMarkdown,
        markdown: renderIssueSummaryMarkdown(template, summaryWithoutMarkdown),
      } satisfies GeneratedIssueSummary;

      issueSummaries.set(issue.issueNumber, generatedSummary);
      await this.indexGeneratedSummary({
        repo: input.payload.repo,
        snapshotId: input.snapshotId,
        summary: generatedSummary,
      });
    }

    const issues = input.payload.issues.flatMap((issue) => {
      const summary = issueSummaries.get(issue.issueNumber);
      return summary ? [summary] : [];
    });

    const index: SnapshotSummaryIndex = {
      repo: input.payload.repo,
      generatedAt,
      model,
      templatePath: "docs/pr-sum-standard/template.txt",
      functionLineages: buildFunctionLineages(
        input.payload.issues,
        input.payload.repo,
      ),
      issues,
    };

    const ast: SnapshotAstArtifact = {
      repo: input.payload.repo,
      generatedAt,
      tree: createHistoryTree(input.payload, index),
    };

    return { index, ast };
  }
}
