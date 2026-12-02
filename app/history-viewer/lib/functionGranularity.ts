import type {
  FunctionChangeInstance,
  FunctionDetectionConfidence,
  FunctionIdentityRecord,
  FunctionKind,
  FunctionLineageRecord,
  FunctionMappingStatus,
  FunctionVersionRecord,
  HistoricalIssueEntry,
} from "@/app/history-viewer/types";

type ParsedPatchLine = {
  kind: "context" | "add" | "delete";
  content: string;
  beforeLine: number | null;
  afterLine: number | null;
};

type ParsedHunk = {
  hunkIndex: number;
  header: string;
  beforeStart: number;
  beforeCount: number;
  afterStart: number;
  afterCount: number;
  lines: ParsedPatchLine[];
};

type CallableCandidate = {
  name: string;
  signature: string;
  kind: FunctionKind;
  line: number | null;
  side: "before" | "after" | "both";
  detectionMethod: string;
  confidence: FunctionDetectionConfidence;
};

const NON_SOURCE_EXTENSIONS = new Set([
  "css",
  "csv",
  "html",
  "ini",
  "json",
  "lock",
  "md",
  "scss",
  "svg",
  "toml",
  "txt",
  "xml",
  "yaml",
  "yml",
]);

const CONTROL_WORDS = new Set([
  "if",
  "for",
  "while",
  "switch",
  "catch",
  "return",
  "else",
  "match",
]);

function stableHash(value: string) {
  let hash = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36).padStart(7, "0");
}

function normalizeRepository(repository: string) {
  const normalized = repository.trim().toLowerCase();
  return normalized || "unknown-repository";
}

function parseRange(value: string | undefined) {
  const [startValue, countValue] = (value || "0,0").split(",");
  return {
    start: Number.parseInt(startValue, 10) || 0,
    count: countValue === undefined ? 1 : Number.parseInt(countValue, 10) || 0,
  };
}

export function parseUnifiedDiffHunks(patch: string): ParsedHunk[] {
  const hunks: ParsedHunk[] = [];
  let current: ParsedHunk | null = null;
  let beforeLine = 0;
  let afterLine = 0;

  for (const rawLine of (patch || "").split("\n")) {
    const headerMatch = rawLine.match(
      /^@@\s+-(\d+(?:,\d+)?)\s+\+(\d+(?:,\d+)?)\s+@@(.*)$/,
    );
    if (headerMatch) {
      const before = parseRange(headerMatch[1]);
      const after = parseRange(headerMatch[2]);
      current = {
        hunkIndex: hunks.length,
        header: rawLine,
        beforeStart: before.start,
        beforeCount: before.count,
        afterStart: after.start,
        afterCount: after.count,
        lines: [],
      };
      beforeLine = before.start;
      afterLine = after.start;
      hunks.push(current);
      continue;
    }

    if (!current || rawLine.startsWith("\\ No newline")) {
      continue;
    }

    if (rawLine.startsWith("+") && !rawLine.startsWith("+++")) {
      current.lines.push({
        kind: "add",
        content: rawLine.slice(1),
        beforeLine: null,
        afterLine,
      });
      afterLine += 1;
    } else if (rawLine.startsWith("-") && !rawLine.startsWith("---")) {
      current.lines.push({
        kind: "delete",
        content: rawLine.slice(1),
        beforeLine,
        afterLine: null,
      });
      beforeLine += 1;
    } else {
      const content = rawLine.startsWith(" ") ? rawLine.slice(1) : rawLine;
      current.lines.push({
        kind: "context",
        content,
        beforeLine,
        afterLine,
      });
      beforeLine += 1;
      afterLine += 1;
    }
  }

  return hunks;
}

function cleanSignature(content: string) {
  return content.trim().replace(/\s+/g, " ").slice(0, 500);
}

function detectCallable(
  content: string,
  line: number | null,
  side: CallableCandidate["side"],
  detectionMethod: string,
): CallableCandidate | null {
  const signature = cleanSignature(content);
  if (!signature) {
    return null;
  }

  const patterns: Array<{
    regex: RegExp;
    kind: FunctionKind;
    confidence: FunctionDetectionConfidence;
  }> = [
    {
      regex: /^(?:export\s+)?(?:default\s+)?(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(/,
      kind: "function",
      confidence: "high",
    },
    {
      regex: /^(?:export\s+)?(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=.*=>/,
      kind: "arrow_function",
      confidence: "high",
    },
    {
      regex: /^(?:async\s+)?def\s+([A-Za-z_]\w*)\s*\(/,
      kind: "function",
      confidence: "high",
    },
    {
      regex: /^(?:pub(?:\([^)]*\))?\s+)?(?:async\s+)?fn\s+([A-Za-z_]\w*)\s*(?:<[^>]+>)?\s*\(/,
      kind: "function",
      confidence: "high",
    },
    {
      regex: /^func\s+(?:\([^)]*\)\s*)?([A-Za-z_]\w*)\s*\(/,
      kind: "function",
      confidence: "high",
    },
    {
      regex: /^(?:public|private|protected|static|final|virtual|override|abstract|async|readonly|\s)+\s*([A-Za-z_$][\w$]*)\s*\([^;]*\)\s*(?::[^={]+)?\s*(?:\{|=>)?$/,
      kind: "method",
      confidence: "medium",
    },
    {
      regex: /^([A-Za-z_$][\w$]*)\s*\([^;]*\)\s*(?::[^={]+)?\s*(?:\{|=>)\s*$/,
      kind: "method",
      confidence: "medium",
    },
  ];

  for (const pattern of patterns) {
    const match = signature.match(pattern.regex);
    const name = match?.[1];
    if (!name || CONTROL_WORDS.has(name)) {
      continue;
    }
    return {
      name,
      signature,
      kind: name === "constructor" ? "constructor" : pattern.kind,
      line,
      side,
      detectionMethod,
      confidence: pattern.confidence,
    };
  }

  return null;
}

function findCallableCandidate(hunk: ParsedHunk) {
  const addedCandidates = hunk.lines.flatMap((line) => {
    if (line.kind !== "add") {
      return [];
    }
    const candidate = detectCallable(
      line.content,
      line.afterLine,
      "after",
      "changed_signature",
    );
    return candidate ? [candidate] : [];
  });
  const deletedCandidates = hunk.lines.flatMap((line) => {
    if (line.kind !== "delete") {
      return [];
    }
    const candidate = detectCallable(
      line.content,
      line.beforeLine,
      "before",
      "changed_signature",
    );
    return candidate ? [candidate] : [];
  });
  const changedNames = new Set(
    [...addedCandidates, ...deletedCandidates].map((candidate) => candidate.name),
  );
  if (changedNames.size > 1) {
    return {
      candidate: null,
      beforeCandidate: null,
      afterCandidate: null,
      ambiguous: true,
    };
  }

  if (addedCandidates.length > 0 && deletedCandidates.length > 0) {
    return {
      candidate: {
        ...addedCandidates[0],
        side: "both" as const,
      },
      beforeCandidate: deletedCandidates[0],
      afterCandidate: addedCandidates[0],
      ambiguous: false,
    };
  }

  const headerContext = hunk.header.replace(/^@@.*@@\s*/, "");
  const headerCandidate = detectCallable(
    headerContext,
    hunk.afterStart || hunk.beforeStart || null,
    "both",
    "unified_diff_header",
  );
  if (headerCandidate) {
    return {
      candidate: headerCandidate,
      beforeCandidate: headerCandidate,
      afterCandidate: headerCandidate,
      ambiguous: false,
    };
  }

  const orderedLines = [
    ...hunk.lines.filter((line) => line.kind === "context"),
    ...hunk.lines.filter((line) => line.kind === "add"),
    ...hunk.lines.filter((line) => line.kind === "delete"),
  ];
  for (const line of orderedLines) {
    const candidate = detectCallable(
      line.content,
      line.afterLine ?? line.beforeLine,
      line.kind === "add" ? "after" : line.kind === "delete" ? "before" : "both",
      line.kind === "context" ? "patch_context_signature" : "changed_signature",
    );
    if (candidate) {
      return {
        candidate,
        beforeCandidate: candidate.side === "after" ? null : candidate,
        afterCandidate: candidate.side === "before" ? null : candidate,
        ambiguous: false,
      };
    }
  }

  return {
    candidate: null,
    beforeCandidate: null,
    afterCandidate: null,
    ambiguous: false,
  };
}

function isClearlyOutsideFunction(filePath: string, hunk: ParsedHunk) {
  const extension = filePath.split(".").pop()?.toLowerCase() || "";
  if (NON_SOURCE_EXTENSIONS.has(extension)) {
    return true;
  }

  const changed = hunk.lines
    .filter((line) => line.kind !== "context")
    .map((line) => line.content.trim())
    .filter(Boolean);
  return (
    changed.length > 0 &&
    changed.every((line) =>
      /^(?:import\b|export\s+\{?|from\b|use\b|package\b|#include\b|using\b)/.test(
        line,
      ),
    )
  );
}

function buildSnippet(hunk: ParsedHunk, side: "before" | "after") {
  return hunk.lines
    .filter((line) =>
      side === "before" ? line.kind !== "add" : line.kind !== "delete",
    )
    .map((line) => line.content)
    .join("\n")
    .trim()
    .slice(0, 2000);
}

function versionId(
  functionId: string,
  commitSha: string,
  side: "before" | "after",
) {
  return `fv_${stableHash(`${functionId}:${commitSha}:${side}`)}`;
}

function buildFunctionVersion(input: {
  functionId: string;
  commitSha: string;
  filePath: string;
  side: "before" | "after";
  candidate: CallableCandidate;
  hunk: ParsedHunk;
  snippet: string;
}): FunctionVersionRecord {
  const isBefore = input.side === "before";
  const hunkStart = isBefore ? input.hunk.beforeStart : input.hunk.afterStart;
  const hunkCount = isBefore ? input.hunk.beforeCount : input.hunk.afterCount;
  const startLine = input.candidate.line ?? hunkStart;

  return {
    versionId: versionId(input.functionId, input.commitSha, input.side),
    functionId: input.functionId,
    commitSha: input.commitSha,
    side: input.side,
    filePath: input.filePath,
    signature: input.candidate.signature,
    startLine,
    endLine: Math.max(startLine, hunkStart + Math.max(hunkCount, 1) - 1),
    rangeSource:
      input.candidate.detectionMethod === "changed_signature"
        ? "signature_line"
        : "hunk_estimate",
    snippet: input.snippet,
    detectionMethod: input.candidate.detectionMethod,
  };
}

export function identifyFunctionChanges(
  issue: HistoricalIssueEntry,
  repository = "unknown-repository",
): FunctionChangeInstance[] {
  const normalizedRepository = normalizeRepository(repository);
  const instances: FunctionChangeInstance[] = [];

  for (const commit of issue.commits) {
    for (const change of commit.codeChanges) {
      for (const hunk of parseUnifiedDiffHunks(change.patch || "")) {
        const detection = findCallableCandidate(hunk);
        const candidate = detection.candidate;
        const outsideFunction =
          !candidate &&
          !detection.ambiguous &&
          isClearlyOutsideFunction(change.filename, hunk);
        const mappingStatus: FunctionMappingStatus = candidate
          ? "mapped"
          : outsideFunction
            ? "outside_function"
            : "unresolved";
        const confidence: FunctionDetectionConfidence = candidate
          ? candidate.confidence
          : outsideFunction
            ? "high"
            : "unresolved";
        const functionId = candidate
          ? `fn_${stableHash(
              `${normalizedRepository}:${change.filename}:${candidate.name}`,
            )}`
          : null;
        const addedLines = hunk.lines.filter((line) => line.kind === "add").length;
        const deletedLines = hunk.lines.filter(
          (line) => line.kind === "delete",
        ).length;
        const patchRef = `patch:${commit.sha}:${change.filename}`;
        const hunkEvidenceRef = `${patchRef}:hunk:${hunk.hunkIndex}`;
        const beforeVersionId =
          functionId && candidate?.side !== "after"
            ? versionId(functionId, commit.sha, "before")
            : null;
        const afterVersionId =
          functionId && candidate?.side !== "before"
            ? versionId(functionId, commit.sha, "after")
            : null;
        const startLine = candidate?.line ?? null;
        const estimatedCount = Math.max(hunk.beforeCount, hunk.afterCount, 1);
        const identityBasis = functionId || mappingStatus;
        const changeId = `chg_${stableHash(
          `${normalizedRepository}:${issue.issueNumber}:${commit.sha}:${change.filename}:${hunk.hunkIndex}:${identityBasis}`,
        )}`;
        const beforeSnippet = buildSnippet(hunk, "before");
        const afterSnippet = buildSnippet(hunk, "after");
        const identity: FunctionIdentityRecord | null =
          functionId && candidate
            ? {
                functionId,
                repository: normalizedRepository,
                functionName: candidate.name,
                qualifiedName: candidate.name,
                currentFilePath: change.filename,
                functionKind: candidate.kind,
              }
            : null;
        const beforeVersion =
          functionId && detection.beforeCandidate
            ? buildFunctionVersion({
                functionId,
                commitSha: commit.sha,
                filePath: change.filename,
                side: "before",
                candidate: detection.beforeCandidate,
                hunk,
                snippet: beforeSnippet,
              })
            : null;
        const afterVersion =
          functionId && detection.afterCandidate
            ? buildFunctionVersion({
                functionId,
                commitSha: commit.sha,
                filePath: change.filename,
                side: "after",
                candidate: detection.afterCandidate,
                hunk,
                snippet: afterSnippet,
              })
            : null;

        instances.push({
          changeId,
          repository: normalizedRepository,
          pullRequestNumber: issue.issueNumber,
          commitSha: commit.sha,
          committedAt: commit.committedAt,
          parentCommitSha: null,
          filePath: change.filename,
          functionId,
          beforeVersionId: beforeVersion?.versionId || beforeVersionId,
          afterVersionId: afterVersion?.versionId || afterVersionId,
          functionName: candidate?.name || null,
          qualifiedName: candidate?.name || null,
          signature: candidate?.signature || null,
          functionKind: candidate?.kind || null,
          identity,
          beforeVersion,
          afterVersion,
          mappingStatus,
          confidence,
          detectionMethod:
            candidate?.detectionMethod ||
            (detection.ambiguous
              ? "possible_rename_or_ambiguous_multiple_callables"
              : outsideFunction
                ? "non_function_file_or_module_statement"
                : "no_supported_signature_in_patch_context"),
          startLine,
          endLine: startLine === null ? null : startLine + estimatedCount - 1,
          rangeSource: candidate
            ? candidate.detectionMethod === "changed_signature"
              ? "signature_line"
              : "hunk_estimate"
            : "unavailable",
          affectedHunks: [
            {
              hunkIndex: hunk.hunkIndex,
              header: hunk.header,
              beforeStart: hunk.beforeStart,
              beforeEnd: Math.max(
                hunk.beforeStart,
                hunk.beforeStart + hunk.beforeCount - 1,
              ),
              afterStart: hunk.afterStart,
              afterEnd: Math.max(
                hunk.afterStart,
                hunk.afterStart + hunk.afterCount - 1,
              ),
              addedLines,
              deletedLines,
              evidenceRef: hunkEvidenceRef,
            },
          ],
          beforeSnippet,
          afterSnippet,
          evidenceRefs: [patchRef, hunkEvidenceRef],
          evidenceScope: "diff_hunk",
          lineageStatus: candidate
            ? "supported_same_path_and_name"
            : outsideFunction
              ? "not_applicable"
              : "unresolved",
        });
      }
    }
  }

  return instances;
}

export function buildFunctionLineages(
  issues: HistoricalIssueEntry[],
  repository = "unknown-repository",
): FunctionLineageRecord[] {
  const mappedChanges = issues
    .flatMap((issue) => identifyFunctionChanges(issue, repository))
    .filter(
      (change): change is FunctionChangeInstance & {
        functionId: string;
        identity: FunctionIdentityRecord;
      } => Boolean(change.functionId && change.identity),
    );
  const changesByFunction = new Map<string, typeof mappedChanges>();

  for (const change of mappedChanges) {
    const existing = changesByFunction.get(change.functionId) || [];
    existing.push(change);
    changesByFunction.set(change.functionId, existing);
  }

  return [...changesByFunction.entries()]
    .map(([functionId, changes]) => {
      const sortedChanges = [...changes].sort((left, right) => {
        const timeDifference =
          new Date(left.committedAt).getTime() -
          new Date(right.committedAt).getTime();
        return (
          timeDifference ||
          left.pullRequestNumber - right.pullRequestNumber ||
          (left.affectedHunks[0]?.hunkIndex || 0) -
            (right.affectedHunks[0]?.hunkIndex || 0)
        );
      });
      const versionsById = new Map<string, FunctionVersionRecord>();
      for (const change of sortedChanges) {
        if (change.beforeVersion) {
          versionsById.set(change.beforeVersion.versionId, change.beforeVersion);
        }
        if (change.afterVersion) {
          versionsById.set(change.afterVersion.versionId, change.afterVersion);
        }
      }
      const first = sortedChanges[0];
      const last = sortedChanges.at(-1) || first;

      return {
        functionId,
        identity: {
          ...last.identity,
          currentFilePath: last.filePath,
        },
        firstSeenAt: first.committedAt,
        lastSeenAt: last.committedAt,
        pullRequestNumbers: [
          ...new Set(sortedChanges.map((change) => change.pullRequestNumber)),
        ],
        versions: [...versionsById.values()],
        changes: sortedChanges,
      } satisfies FunctionLineageRecord;
    })
    .sort((left, right) => left.functionId.localeCompare(right.functionId));
}
