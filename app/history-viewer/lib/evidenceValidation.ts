import type {
  GeneratedIssueSummary,
  HistoricalIssueEntry,
  SummaryChangeContrastSeed,
  SummaryTemporalDirection,
} from "@/app/history-viewer/types";

export type EvidenceContextDocument = {
  temporalDirection: SummaryTemporalDirection;
  evidenceRefs: string[];
};

function isLikelyBotAuthor(author: string) {
  const normalized = author.toLowerCase();
  return normalized.includes("[bot]") || normalized.endsWith("bot");
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export type CandidateDiscussionEvidence = {
  discussionRef: string;
  author: string;
  createdAt: string;
  bodyExcerpt: string;
  path?: string;
  commitSha?: string;
  originalCommitSha?: string;
  line?: number | null;
  originalLine?: number | null;
  matchReasons: Array<
    "same_file" | "same_commit" | "function_mention" | "file_mention"
  >;
};

/**
 * Produces routing candidates only. A candidate still needs semantic review by
 * the narrative generator; path/commit proximity does not prove intent.
 */
export function findCandidateDiscussionEvidence(
  issue: HistoricalIssueEntry,
  seed: SummaryChangeContrastSeed,
  limit = 6,
): CandidateDiscussionEvidence[] {
  const affectedFile = seed.affectedFile || "";
  const functionName = seed.functionName || "";
  const relatedCommits = new Set(seed.relatedCommitIds);

  return issue.discussion
    .filter((entry) => !isLikelyBotAuthor(entry.author))
    .flatMap((entry) => {
      const matchReasons: CandidateDiscussionEvidence["matchReasons"] = [];
      const commitSha = entry.commitSha;
      if (affectedFile && entry.path === affectedFile) {
        matchReasons.push("same_file");
      }
      if (
        commitSha &&
        [...relatedCommits].some(
          (commitId) =>
            commitSha.startsWith(commitId) || commitId.startsWith(commitSha),
        )
      ) {
        matchReasons.push("same_commit");
      }

      const body = entry.body.toLowerCase();
      if (
        functionName &&
        new RegExp(`\\b${escapeRegExp(functionName)}\\b`, "i").test(
          entry.body,
        )
      ) {
        matchReasons.push("function_mention");
      }
      if (affectedFile && body.includes(affectedFile.toLowerCase())) {
        matchReasons.push("file_mention");
      }

      const hasLocalScopeMatch = matchReasons.some(
        (reason) =>
          reason === "same_file" ||
          reason === "function_mention" ||
          reason === "file_mention",
      );
      if (!hasLocalScopeMatch) {
        return [];
      }

      return [
        {
          discussionRef: `${entry.type}:${entry.id}`,
          author: entry.author,
          createdAt: entry.createdAt,
          bodyExcerpt: entry.body.slice(0, 800),
          path: entry.path,
          commitSha: entry.commitSha,
          originalCommitSha: entry.originalCommitSha,
          line: entry.line,
          originalLine: entry.originalLine,
          matchReasons,
        } satisfies CandidateDiscussionEvidence,
      ];
    })
    .sort((left, right) => {
      const score = (candidate: CandidateDiscussionEvidence) =>
        candidate.matchReasons.reduce(
          (total, reason) =>
            total +
            (reason === "same_file"
              ? 4
              : reason === "same_commit"
                ? 3
                : reason === "function_mention"
                  ? 2
                  : 1),
          0,
        );
      return score(right) - score(left);
    })
    .slice(0, limit);
}

export function buildAllowedOriginalEvidenceRefs(
  issue: HistoricalIssueEntry,
  documents: EvidenceContextDocument[],
) {
  const allowedRefs = new Set<string>([`issue:${issue.issueNumber}`]);
  for (const discussion of issue.discussion) {
    allowedRefs.add(`${discussion.type}:${discussion.id}`);
  }
  for (const commit of issue.commits) {
    allowedRefs.add(`commit:${commit.sha}`);
    for (const change of commit.codeChanges) {
      allowedRefs.add(`patch:${commit.sha}:${change.filename}`);
    }
  }
  for (const document of documents) {
    if (document.temporalDirection !== "future") {
      for (const evidenceRef of document.evidenceRefs) {
        allowedRefs.add(evidenceRef);
      }
    }
  }
  return allowedRefs;
}

export function sanitizeOriginalRationaleEvidence(
  rows: GeneratedIssueSummary["whatChanged"],
  issue: HistoricalIssueEntry,
  documents: EvidenceContextDocument[],
) {
  const allowedRefs = buildAllowedOriginalEvidenceRefs(issue, documents);

  return rows.map((row) => {
    const evidenceRefs = row.evidenceRefs.filter((evidenceRef) =>
      allowedRefs.has(evidenceRef),
    );
    if (evidenceRefs.length > 0) {
      return { ...row, evidenceRefs };
    }

    const relatedCommitRefs = row.relatedCommitIds.flatMap((commitId) => {
      const commit = issue.commits.find((entry) =>
        entry.sha.startsWith(commitId),
      );
      return commit ? [`commit:${commit.sha}`] : [];
    });

    return {
      ...row,
      evidenceRefs:
        relatedCommitRefs.length > 0
          ? relatedCommitRefs
          : [`issue:${issue.issueNumber}`],
      evidenceSource: "inferred" as const,
    };
  });
}
