import assert from "node:assert/strict";
import test from "node:test";

import {
  findCandidateDiscussionEvidence,
  sanitizeOriginalRationaleEvidence,
} from "../app/history-viewer/lib/evidenceValidation.ts";
import {
  buildFunctionLineages,
  identifyFunctionChanges,
} from "../app/history-viewer/lib/functionGranularity.ts";
import { inferChangeContrastSeeds } from "../app/history-viewer/lib/issueAnalysis.ts";
import type {
  HistoricalCommitEntry,
  HistoricalIssueEntry,
} from "../app/history-viewer/types.ts";

function buildIssue(input: {
  issueNumber?: number;
  patches: Array<{ filename: string; patch: string; sha?: string }>;
  summary?: string | null;
}): HistoricalIssueEntry {
  const commitsBySha = new Map<string, HistoricalCommitEntry>();
  for (const [index, entry] of input.patches.entries()) {
    const sha = entry.sha || `commit-${index + 1}`;
    const commit = commitsBySha.get(sha) || {
      sha,
      message: `Commit ${index + 1}`,
      author: "fixture",
      committedAt: `2026-01-${String(index + 1).padStart(2, "0")}T00:00:00Z`,
      url: `https://example.test/commit/${sha}`,
      codeChanges: [],
    };
    commit.codeChanges.push({ filename: entry.filename, patch: entry.patch });
    commitsBySha.set(sha, commit);
  }

  return {
    issueNumber: input.issueNumber || 101,
    title: "Synthetic function-granularity fixture",
    url: "https://example.test/pull/101",
    createdAt: "2026-01-01T00:00:00Z",
    summary: input.summary ?? null,
    discussion: [],
    commits: [...commitsBySha.values()],
  };
}

test("Test 01 - maps a single function modification and both patch sides", () => {
  const issue = buildIssue({
    patches: [
      {
        filename: "src/total.ts",
        patch: [
          "@@ -1,4 +1,4 @@ function calculateTotal(items) {",
          " function calculateTotal(items) {",
          "-  return items.length;",
          "+  return items.reduce((sum, item) => sum + item.price, 0);",
          " }",
        ].join("\n"),
      },
    ],
  });

  const [change] = identifyFunctionChanges(issue, "example/shop");
  assert.equal(change.mappingStatus, "mapped");
  assert.equal(change.functionName, "calculateTotal");
  assert.ok(change.beforeVersionId);
  assert.ok(change.afterVersionId);
  assert.equal(change.identity?.functionId, change.functionId);
  assert.equal(change.beforeVersion?.side, "before");
  assert.equal(change.afterVersion?.side, "after");
  assert.match(change.beforeVersion?.snippet || "", /items\.length/);
  assert.match(change.afterVersion?.snippet || "", /items\.reduce/);
  assert.equal(change.affectedHunks[0].addedLines, 1);
  assert.equal(change.affectedHunks[0].deletedLines, 1);
});

test("Test 02 - keeps multiple functions in one PR as separate instances", () => {
  const issue = buildIssue({
    patches: [
      {
        filename: "src/checks.ts",
        patch: [
          "@@ -1,3 +1,3 @@ function alpha(value) {",
          " function alpha(value) {",
          "-  return value > 0;",
          "+  return value >= 0;",
          " }",
          "@@ -8,3 +8,3 @@ function beta(value) {",
          " function beta(value) {",
          "-  return value < 10;",
          "+  return value <= 10;",
          " }",
        ].join("\n"),
      },
    ],
  });

  const changes = identifyFunctionChanges(issue, "example/checks");
  assert.equal(changes.length, 2);
  assert.deepEqual(
    changes.map((change) => change.functionName),
    ["alpha", "beta"],
  );
  assert.notEqual(changes[0].changeId, changes[1].changeId);
  assert.notEqual(changes[0].functionId, changes[1].functionId);
});

test("Test 03 - does not merge the same category across different functions", () => {
  const issue = buildIssue({
    patches: [
      {
        filename: "src/access.ts",
        patch: [
          "@@ -1,4 +1,4 @@ function canRead(user) {",
          " function canRead(user) {",
          "-  if (user.active) {",
          "+  if (user.active && user.verified) {",
          "     return true;",
          "@@ -10,4 +10,4 @@ function canWrite(user) {",
          " function canWrite(user) {",
          "-  if (user.admin) {",
          "+  if (user.admin && !user.suspended) {",
          "     return true;",
        ].join("\n"),
      },
    ],
  });

  const seeds = inferChangeContrastSeeds(issue, "example/access").filter(
    (seed) => seed.change === "Control structure condition",
  );
  assert.equal(seeds.length, 2);
  assert.deepEqual(
    seeds.map((seed) => seed.functionName),
    ["canRead", "canWrite"],
  );
  assert.notEqual(seeds[0].changeId, seeds[1].changeId);
  assert.notDeepEqual(seeds[0].affectedHunks, seeds[1].affectedHunks);
});

test("Test 04 - preserves a logical function ID across separate PRs", () => {
  const patch = [
    "@@ -1,3 +1,3 @@ function normalize(value) {",
    " function normalize(value) {",
    "-  return value.trim();",
    "+  return value.trim().toLowerCase();",
    " }",
  ].join("\n");
  const firstIssue = buildIssue({
    issueNumber: 201,
    patches: [{ filename: "src/text.ts", patch, sha: "a1" }],
  });
  const secondIssue = buildIssue({
    issueNumber: 202,
    patches: [{ filename: "src/text.ts", patch, sha: "b2" }],
  });
  firstIssue.commits[0].committedAt = "2026-01-01T00:00:00Z";
  secondIssue.commits[0].committedAt = "2026-02-01T00:00:00Z";
  const first = identifyFunctionChanges(firstIssue, "example/text")[0];
  const second = identifyFunctionChanges(secondIssue, "example/text")[0];
  const [lineage] = buildFunctionLineages(
    [secondIssue, firstIssue],
    "example/text",
  );

  assert.equal(first.functionId, second.functionId);
  assert.notEqual(first.changeId, second.changeId);
  assert.notEqual(first.afterVersionId, second.afterVersionId);
  assert.equal(lineage.functionId, first.functionId);
  assert.deepEqual(lineage.pullRequestNumbers, [201, 202]);
  assert.deepEqual(
    lineage.changes.map((change) => change.commitSha),
    ["a1", "b2"],
  );
  assert.equal(lineage.versions.length, 4);
});

test("Test 05 - missing rationale remains patch evidence, not human intent", () => {
  const issue = buildIssue({
    patches: [
      {
        filename: "src/value.ts",
        patch: [
          "@@ -1,3 +1,3 @@ function value() {",
          " function value() {",
          "-  return 1;",
          "+  return 2;",
          " }",
        ].join("\n"),
      },
    ],
  });
  const seeds = inferChangeContrastSeeds(issue, "example/value");

  assert.ok(seeds.length > 0);
  assert.ok(seeds.every((seed) => seed.evidenceSource === "patch_excerpt"));
  assert.ok(
    seeds.every((seed) =>
      seed.evidenceRefs.every((reference) => reference.startsWith("patch:")),
    ),
  );
});

test("Test 06 - reports a possible rename as unresolved lineage", () => {
  const issue = buildIssue({
    patches: [
      {
        filename: "src/rename.ts",
        patch: [
          "@@ -1,3 +1,3 @@",
          "-function oldName(value) {",
          "+function newName(value) {",
          "   return value;",
          " }",
        ].join("\n"),
      },
    ],
  });
  const [change] = identifyFunctionChanges(issue, "example/rename");

  assert.equal(change.mappingStatus, "unresolved");
  assert.equal(change.functionId, null);
  assert.equal(
    change.detectionMethod,
    "possible_rename_or_ambiguous_multiple_callables",
  );
});

test("Test 07 - keeps configuration changes outside functions", () => {
  const issue = buildIssue({
    patches: [
      {
        filename: "config/settings.json",
        patch: [
          "@@ -1,3 +1,3 @@",
          " {",
          "-  \"enabled\": false",
          "+  \"enabled\": true",
          " }",
        ].join("\n"),
      },
    ],
  });
  const [change] = identifyFunctionChanges(issue, "example/config");

  assert.equal(change.mappingStatus, "outside_function");
  assert.equal(change.functionId, null);
  assert.equal(change.lineageStatus, "not_applicable");
});

test("Test 08 - removes invalid evidence and falls back to a real commit", () => {
  const issue = buildIssue({
    patches: [
      {
        filename: "src/value.ts",
        sha: "abc123",
        patch: "@@ -1 +1 @@ function value() {\n-return 1;\n+return 2;",
      },
    ],
  });
  const [result] = sanitizeOriginalRationaleEvidence(
    [
      {
        change: "Value changed",
        rationale: "Unsupported generated rationale",
        relatedCommitIds: ["abc123"],
        evidenceRefs: ["discussion:does-not-exist"],
        evidenceSource: "discussion",
      },
    ],
    issue,
    [],
  );

  assert.deepEqual(result.evidenceRefs, ["commit:abc123"]);
  assert.equal(result.evidenceSource, "inferred");
});

test("Test 09 - routes same-file human review evidence to the local seed", () => {
  const issue = buildIssue({
    patches: [
      {
        sha: "abc123",
        filename: "src/build.ts",
        patch: [
          "@@ -10,3 +10,4 @@ export async function build() {",
          "-  return compile()",
          "+  validateEnvironment()",
          "+  return compile()",
        ].join("\n"),
      },
    ],
  });
  issue.discussion = [
    {
      id: 10,
      type: "review_comment",
      author: "reviewer",
      createdAt: "2026-01-01T01:00:00Z",
      body: "Fail before compiling so workers never observe conflicting state.",
      path: "src/build.ts",
      commitSha: "abc123",
      originalCommitSha: "abc123",
      originalLine: 11,
    },
    {
      id: 11,
      type: "review_comment",
      author: "automation[bot]",
      createdAt: "2026-01-01T01:01:00Z",
      body: "Automated review noise.",
      path: "src/build.ts",
      commitSha: "abc123",
    },
  ];

  const seed = inferChangeContrastSeeds(issue, "example/repo")[0];
  assert.ok(seed);
  const candidates = findCandidateDiscussionEvidence(issue, seed);

  assert.deepEqual(
    candidates.map((candidate) => candidate.discussionRef),
    ["review_comment:10"],
  );
  assert.deepEqual(candidates[0]?.matchReasons, ["same_file", "same_commit"]);
  assert.match(candidates[0]?.bodyExcerpt || "", /Fail before compiling/);
});
