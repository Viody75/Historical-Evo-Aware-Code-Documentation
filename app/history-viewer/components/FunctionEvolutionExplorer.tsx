"use client";

import { useMemo, useState } from "react";

import { EvidenceReferenceLinks } from "@/app/history-viewer/components/EvidenceReferenceLinks";
import { RationaleSections } from "@/app/history-viewer/components/RationaleSections";
import {
  buildFunctionLineages,
  identifyFunctionChanges,
} from "@/app/history-viewer/lib/functionGranularity";
import type {
  FunctionChangeInstance,
  FunctionLineageRecord,
  HistoricalExportPayload,
  SnapshotNavigationTarget,
  SnapshotSummaryIndex,
  SummaryChangeContrastEntry,
} from "@/app/history-viewer/types";

type VisibleStatus = "mapped" | "unresolved";

type ChronologyStep = {
  key: string;
  pullRequestNumber: number;
  commitSha: string;
  committedAt: string;
  changes: FunctionChangeInstance[];
};

type HighlightedCodeLine = {
  lineNumber: number;
  text: string;
  kind: "context" | "removed" | "added";
};

type ChangeListItem = {
  key: string;
  representative: FunctionChangeInstance;
  changes: FunctionChangeInstance[];
  changeCount: number;
};

function shortSha(sha: string) {
  return sha.slice(0, 8);
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString("id-ID", {
        dateStyle: "medium",
        timeStyle: "short",
      });
}

function statusTone(status: VisibleStatus) {
  return status === "mapped"
    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
    : "border-amber-200 bg-amber-50 text-amber-800";
}

function compareChangesChronologically(
  left: FunctionChangeInstance,
  right: FunctionChangeInstance,
) {
  const dateDelta =
    new Date(left.committedAt).getTime() -
    new Date(right.committedAt).getTime();
  return (
    dateDelta ||
    left.commitSha.localeCompare(right.commitSha) ||
    left.changeId.localeCompare(right.changeId)
  );
}

function buildChangeListItems(changes: FunctionChangeInstance[]) {
  const grouped = new Map<string, FunctionChangeInstance[]>();

  for (const change of changes) {
    const key = change.functionId
      ? `function:${change.functionId}`
      : `unresolved-file:${change.filePath}`;
    const current = grouped.get(key) || [];
    current.push(change);
    grouped.set(key, current);
  }

  return [...grouped.entries()]
    .map<ChangeListItem>(([key, groupedChanges]) => {
      const orderedChanges = [...groupedChanges].sort(
        compareChangesChronologically,
      );
      const commitKeys = new Set(
        orderedChanges.map(
          (change) => `${change.pullRequestNumber}:${change.commitSha}`,
        ),
      );

      return {
        key,
        representative: orderedChanges[0],
        changes: orderedChanges,
        changeCount: commitKeys.size,
      };
    })
    .sort(
      (left, right) =>
        right.changeCount - left.changeCount ||
        compareChangesChronologically(
          left.representative,
          right.representative,
        ),
    );
}

function explainUnresolved(change: FunctionChangeInstance) {
  if (
    change.detectionMethod === "possible_rename_or_ambiguous_multiple_callables"
  ) {
    return "Pemetaan berhenti karena konteks patch memuat nama lama/baru atau lebih dari satu callable. Sistem tidak memilih identitas secara spekulatif.";
  }
  if (change.detectionMethod === "no_supported_signature_in_patch_context") {
    return "Pemetaan berhenti karena header dan baris konteks hunk tidak memuat signature fungsi yang didukung oleh parser deterministik.";
  }
  if (change.detectionMethod === "no_matching_function_change_instance") {
    return "Pemetaan berhenti karena seed perubahan tidak menemukan change instance dengan commit, file, dan hunk yang sama.";
  }
  return `Pemetaan berhenti pada tahap ${change.detectionMethod}. Identitas fungsi sengaja dibiarkan unresolved agar tidak menghasilkan hubungan yang keliru.`;
}

function buildChronology(
  selectedChange: FunctionChangeInstance,
  lineage: FunctionLineageRecord | null,
  groupedChanges: FunctionChangeInstance[],
) {
  const source = lineage?.changes.length
    ? lineage.changes
    : groupedChanges.length
      ? groupedChanges
      : [selectedChange];
  const grouped = new Map<string, ChronologyStep>();

  for (const change of source) {
    const key = `${change.pullRequestNumber}:${change.commitSha}`;
    const existing = grouped.get(key);
    if (existing) {
      existing.changes.push(change);
      continue;
    }
    grouped.set(key, {
      key,
      pullRequestNumber: change.pullRequestNumber,
      commitSha: change.commitSha,
      committedAt: change.committedAt,
      changes: [change],
    });
  }

  return [...grouped.values()].sort((left, right) => {
    const dateDelta =
      new Date(left.committedAt).getTime() -
      new Date(right.committedAt).getTime();
    return dateDelta || left.commitSha.localeCompare(right.commitSha);
  });
}

function findRationales(
  summaryIndex: SnapshotSummaryIndex | null,
  change: FunctionChangeInstance,
) {
  const issueSummary = summaryIndex?.issues.find(
    (issue) => issue.issueNumber === change.pullRequestNumber,
  );
  return (issueSummary?.changeContrast || []).filter(
    (entry) =>
      entry.changeId === change.changeId ||
      entry.changeId?.startsWith(`${change.changeId}:`),
  );
}

function buildSnippetDiff(beforeSnippet: string, afterSnippet: string) {
  const beforeLines = beforeSnippet ? beforeSnippet.split("\n") : [];
  const afterLines = afterSnippet ? afterSnippet.split("\n") : [];
  const longestCommonSubsequence = Array.from(
    { length: beforeLines.length + 1 },
    () => Array<number>(afterLines.length + 1).fill(0),
  );

  for (
    let beforeIndex = beforeLines.length - 1;
    beforeIndex >= 0;
    beforeIndex -= 1
  ) {
    for (
      let afterIndex = afterLines.length - 1;
      afterIndex >= 0;
      afterIndex -= 1
    ) {
      longestCommonSubsequence[beforeIndex][afterIndex] =
        beforeLines[beforeIndex] === afterLines[afterIndex]
          ? longestCommonSubsequence[beforeIndex + 1][afterIndex + 1] + 1
          : Math.max(
              longestCommonSubsequence[beforeIndex + 1][afterIndex],
              longestCommonSubsequence[beforeIndex][afterIndex + 1],
            );
    }
  }

  const unchangedBefore = new Set<number>();
  const unchangedAfter = new Set<number>();
  let beforeIndex = 0;
  let afterIndex = 0;

  while (beforeIndex < beforeLines.length && afterIndex < afterLines.length) {
    if (beforeLines[beforeIndex] === afterLines[afterIndex]) {
      unchangedBefore.add(beforeIndex);
      unchangedAfter.add(afterIndex);
      beforeIndex += 1;
      afterIndex += 1;
    } else if (
      longestCommonSubsequence[beforeIndex + 1][afterIndex] >=
      longestCommonSubsequence[beforeIndex][afterIndex + 1]
    ) {
      beforeIndex += 1;
    } else {
      afterIndex += 1;
    }
  }

  return {
    before: beforeLines.map<HighlightedCodeLine>((text, index) => ({
      lineNumber: index + 1,
      text,
      kind: unchangedBefore.has(index) ? "context" : "removed",
    })),
    after: afterLines.map<HighlightedCodeLine>((text, index) => ({
      lineNumber: index + 1,
      text,
      kind: unchangedAfter.has(index) ? "context" : "added",
    })),
  };
}

function VersionCode({
  title,
  lines,
  side,
  versionId,
  emptyText,
}: {
  title: string;
  lines: HighlightedCodeLine[];
  side: "before" | "after";
  versionId: string | null;
  emptyText: string;
}) {
  const isBefore = side === "before";

  return (
    <article className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div
        className={`border-b px-4 py-3 ${
          isBefore
            ? "border-rose-200 bg-rose-50"
            : "border-emerald-200 bg-emerald-50"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h5
            className={`text-sm font-semibold ${
              isBefore ? "text-rose-950" : "text-emerald-950"
            }`}
          >
            {title}
          </h5>
          <span className="max-w-full break-all font-mono text-[10px] text-violet-700">
            {versionId || "no-version-object"}
          </span>
        </div>
      </div>
      {lines.length > 0 ? (
        <pre className="max-h-80 overflow-auto bg-slate-950 py-3 text-[11px] leading-5 text-slate-100">
          <code>
            {lines.map((line) => {
              const changed = line.kind !== "context";
              return (
                <span
                  key={`${side}:${line.lineNumber}`}
                  className={`grid min-w-max grid-cols-[2rem_2.5rem_minmax(0,1fr)] px-3 ${
                    line.kind === "removed"
                      ? "bg-rose-950/80 text-rose-100"
                      : line.kind === "added"
                        ? "bg-emerald-950/80 text-emerald-100"
                        : "text-slate-300"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`select-none text-center font-bold ${
                      changed
                        ? isBefore
                          ? "text-rose-400"
                          : "text-emerald-400"
                        : "text-slate-700"
                    }`}
                  >
                    {changed ? (isBefore ? "−" : "+") : " "}
                  </span>
                  <span className="select-none border-r border-slate-800 pr-2 text-right text-slate-500">
                    {line.lineNumber}
                  </span>
                  <span className="whitespace-pre px-3">
                    {line.text || " "}
                  </span>
                </span>
              );
            })}
          </code>
        </pre>
      ) : (
        <p className="p-4 text-xs leading-5 text-slate-500">{emptyText}</p>
      )}
    </article>
  );
}

function RationaleCard({
  entry,
  payload,
  issueNumber,
}: {
  entry: SummaryChangeContrastEntry;
  payload: HistoricalExportPayload;
  issueNumber: number;
}) {
  const refs = entry.rationaleEvidenceRefs?.length
    ? entry.rationaleEvidenceRefs
    : entry.evidenceRefs;

  return (
    <article className="rounded-2xl border border-violet-200 bg-violet-50/50 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-white px-2.5 py-1 text-[10px] font-semibold text-violet-700">
          {entry.change}
        </span>
        <span className="rounded-full border border-violet-200 px-2.5 py-1 text-[10px] font-semibold text-slate-700">
          {entry.significance}
        </span>
        <span className="text-[10px] uppercase tracking-wide text-slate-500">
          {entry.rationaleEvidenceSource || entry.evidenceSource} ·{" "}
          {entry.rationaleEvidenceScope || entry.evidenceScope || "diff_hunk"}
        </span>
      </div>
      <div className="mt-4">
        <RationaleSections value={entry.rationale} compact />
      </div>
      <div className="mt-4 border-t border-violet-100 pt-3">
        <EvidenceReferenceLinks
          references={refs}
          payload={payload}
          issueNumber={issueNumber}
        />
      </div>
    </article>
  );
}

function UnresolvedReasons({ changes }: { changes: FunctionChangeInstance[] }) {
  const reasons = [...new Set(changes.map(explainUnresolved))];

  return (
    <section className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
      <h4 className="text-sm font-semibold text-amber-950">
        Alasan unresolved
      </h4>
      <ul className="mt-2 space-y-2 text-sm leading-6 text-amber-950">
        {reasons.map((reason) => (
          <li key={reason} className="flex gap-2">
            <span aria-hidden="true" className="text-amber-600">
              •
            </span>
            <span>{reason}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ChangeDetail({
  change,
  lineage,
  groupedChanges,
  payload,
  summaryIndex,
  onNavigateTimeline,
}: {
  change: FunctionChangeInstance;
  lineage: FunctionLineageRecord | null;
  groupedChanges: FunctionChangeInstance[];
  payload: HistoricalExportPayload;
  summaryIndex: SnapshotSummaryIndex | null;
  onNavigateTimeline: (target: SnapshotNavigationTarget) => void;
}) {
  const chronology = useMemo(
    () => buildChronology(change, lineage, groupedChanges),
    [change, groupedChanges, lineage],
  );
  const initialIndex = Math.max(
    0,
    chronology.findIndex(
      (step) =>
        step.pullRequestNumber === change.pullRequestNumber &&
        step.commitSha === change.commitSha,
    ),
  );
  const [selectedStepIndex, setSelectedStepIndex] = useState(initialIndex);
  const selectedStep = chronology[selectedStepIndex] || chronology[0];

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
              Code history
            </p>
            <h3 className="mt-2 break-words text-xl font-semibold text-slate-950">
              {change.functionName || "Unresolved code scope"}
            </h3>
            <p className="mt-1 break-all font-mono text-xs text-slate-600">
              {change.filePath}
            </p>
          </div>
          <span
            className={`w-fit rounded-full border px-3 py-1 text-xs font-semibold ${statusTone(change.mappingStatus as VisibleStatus)}`}
          >
            {change.mappingStatus}
          </span>
        </div>
      </div>

      {change.mappingStatus === "unresolved" ? (
        <UnresolvedReasons changes={groupedChanges} />
      ) : null}

      <div className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h4 className="text-sm font-semibold text-slate-950">
              Kronologi perubahan
            </h4>
            <p className="mt-1 text-xs text-slate-500">
              Pilih commit untuk membandingkan keadaan sebelum dan sesudah pada
              titik tersebut.
            </p>
          </div>
          <span className="text-xs text-slate-500">
            {chronology.length} commit
          </span>
        </div>
        <div className="mt-4 flex items-center overflow-x-auto pb-2">
          {chronology.map((step, index) => {
            const active = index === selectedStepIndex;
            const newest = index === chronology.length - 1;
            return (
              <div key={step.key} className="flex shrink-0 items-center">
                <button
                  type="button"
                  title={`Commit ${step.commitSha}`}
                  onClick={() => {
                    setSelectedStepIndex(index);
                    onNavigateTimeline({
                      issueNumber: step.pullRequestNumber,
                      commitSha: step.commitSha,
                      filePath: step.changes[0]?.filePath || change.filePath,
                      label: `${change.functionName || "Unresolved file"} · ${shortSha(step.commitSha)}`,
                    });
                  }}
                  className={`min-w-[145px] rounded-xl border px-3 py-2 text-left transition ${
                    active
                      ? "border-violet-400 bg-violet-50 shadow-sm"
                      : "border-slate-200 bg-white hover:border-violet-200"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-mono text-xs font-semibold text-violet-700">
                      {shortSha(step.commitSha)}
                    </p>
                    {newest ? (
                      <span className="rounded-full bg-violet-100 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-violet-700">
                        Newest
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 text-[10px] font-medium text-slate-700">
                    PR #{step.pullRequestNumber}
                  </p>
                  <p className="mt-1 text-[10px] text-slate-500">
                    {formatDate(step.committedAt)}
                  </p>
                </button>
                {index < chronology.length - 1 ? (
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 20 20"
                    className="mx-2 h-4 w-4 shrink-0 text-slate-400"
                    fill="none"
                  >
                    <path
                      d="M4 10h11m-4-4 4 4-4 4"
                      stroke="currentColor"
                      strokeWidth="1.75"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>

      {selectedStep ? (
        <div className="space-y-5">
          {selectedStep.changes.map((stepChange, changeIndex) => {
            const rationales = findRationales(summaryIndex, stepChange);
            const beforeSnippet =
              stepChange.beforeVersion?.snippet || stepChange.beforeSnippet;
            const afterSnippet =
              stepChange.afterVersion?.snippet || stepChange.afterSnippet;
            const snippetDiff = buildSnippetDiff(beforeSnippet, afterSnippet);

            return (
              <article
                key={stepChange.changeId}
                className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50 p-4"
              >
                <div>
                  <div>
                    <p className="text-xs font-semibold text-slate-950">
                      {selectedStep.changes.length > 1
                        ? `Affected scope ${changeIndex + 1}`
                        : "Selected commit change"}
                    </p>
                    <p className="mt-1 break-all font-mono text-[10px] text-slate-500">
                      {stepChange.changeId}
                    </p>
                  </div>
                </div>

                <div className="grid gap-4 2xl:grid-cols-2">
                  <VersionCode
                    title={`Before · ${shortSha(selectedStep.commitSha)}`}
                    lines={snippetDiff.before}
                    side="before"
                    versionId={stepChange.beforeVersionId}
                    emptyText="Tidak ada kode before; perubahan ini mungkin menambahkan fungsi atau patch tidak memuat konteks yang cukup."
                  />
                  <VersionCode
                    title={`After · ${shortSha(selectedStep.commitSha)}${
                      selectedStepIndex === chronology.length - 1
                        ? " (newest)"
                        : ""
                    }`}
                    lines={snippetDiff.after}
                    side="after"
                    versionId={stepChange.afterVersionId}
                    emptyText="Tidak ada kode after; perubahan ini mungkin menghapus fungsi atau patch tidak memuat konteks yang cukup."
                  />
                </div>

                <div>
                  <h5 className="text-sm font-semibold text-slate-950">
                    Rationale perubahan
                  </h5>
                  <div className="mt-3 space-y-3">
                    {rationales.length > 0 ? (
                      rationales.map((entry, index) => (
                        <RationaleCard
                          key={`${entry.changeId || stepChange.changeId}:${index}`}
                          entry={entry}
                          payload={payload}
                          issueNumber={stepChange.pullRequestNumber}
                        />
                      ))
                    ) : (
                      <div className="rounded-xl border border-dashed border-slate-300 bg-white p-4 text-xs leading-5 text-slate-500">
                        Rationale LLM untuk change instance ini belum tersedia.
                        Jalankan Generate atau Regenerate summaries agar
                        rationale disusun dari discussion, commit message, dan
                        patch yang tervalidasi.
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

export function FunctionEvolutionExplorer({
  payload,
  summaryIndex,
  onNavigateTimeline,
}: {
  payload: HistoricalExportPayload;
  summaryIndex: SnapshotSummaryIndex | null;
  onNavigateTimeline: (target: SnapshotNavigationTarget) => void;
}) {
  const allChanges = useMemo(
    () =>
      payload.issues.flatMap((issue) =>
        identifyFunctionChanges(issue, payload.repo),
      ),
    [payload],
  );
  const changes = useMemo(
    () =>
      allChanges.filter(
        (change) => change.mappingStatus !== "outside_function",
      ),
    [allChanges],
  );
  const computedLineages = useMemo(
    () => buildFunctionLineages(payload.issues, payload.repo),
    [payload],
  );
  const lineages = summaryIndex?.functionLineages?.length
    ? summaryIndex.functionLineages
    : computedLineages;
  const [selectedIssue, setSelectedIssue] = useState("all");
  const [selectedStatus, setSelectedStatus] = useState<VisibleStatus>("mapped");
  const [query, setQuery] = useState("");
  const [selectedChangeId, setSelectedChangeId] = useState("");

  const changeListItems = useMemo(
    () => buildChangeListItems(changes),
    [changes],
  );

  const mappedCount = changes.filter(
    (change) => change.mappingStatus === "mapped",
  ).length;
  const unresolvedCount = changes.filter(
    (change) => change.mappingStatus === "unresolved",
  ).length;
  const mappedListCount = changeListItems.filter(
    (item) => item.representative.mappingStatus === "mapped",
  ).length;
  const unresolvedListCount = changeListItems.filter(
    (item) => item.representative.mappingStatus === "unresolved",
  ).length;

  const filteredChangeItems = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return changeListItems.filter((item) => {
      const matchesIssue =
        selectedIssue === "all" ||
        item.changes.some(
          (change) => String(change.pullRequestNumber) === selectedIssue,
        );
      const matchesStatus =
        item.representative.mappingStatus === selectedStatus;
      const matchesQuery =
        !normalizedQuery ||
        item.changes.some((change) =>
          [
            change.functionName,
            change.functionId,
            change.changeId,
            change.filePath,
            change.commitSha,
            change.detectionMethod,
          ].some((value) => value?.toLowerCase().includes(normalizedQuery)),
        );
      return matchesIssue && matchesStatus && matchesQuery;
    });
  }, [changeListItems, query, selectedIssue, selectedStatus]);

  const selectedItem =
    filteredChangeItems.find(
      (item) => item.representative.changeId === selectedChangeId,
    ) ||
    filteredChangeItems[0] ||
    null;
  const selectedChange = selectedItem?.representative || null;
  const selectedLineage = selectedChange?.functionId
    ? lineages.find(
        (lineage) => lineage.functionId === selectedChange.functionId,
      ) || null
    : null;

  const selectStatus = (status: VisibleStatus) => {
    setSelectedStatus(status);
    setSelectedChangeId("");
  };

  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-600">
            Function Change Explorer
          </p>
          <span className="rounded-full border border-violet-200 bg-violet-50 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-violet-700">
            Deterministic mapping + validated LLM rationale
          </span>
        </div>
        <h2 className="mt-2 text-xl font-semibold text-slate-950">
          Change instances dan kronologi kode
        </h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
          Identitas fungsi, versi, dan lokasi hunk dihitung secara
          deterministik. LLM hanya menyusun rationale dari evidence yang
          tersedia dan tervalidasi. Perubahan outside_function tetap disimpan
          dalam data, tetapi sengaja tidak ditampilkan di explorer ini.
        </p>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ["Visible instances", changes.length, "text-slate-950"],
          ["Mapped", mappedCount, "text-emerald-700"],
          ["Unresolved", unresolvedCount, "text-amber-700"],
        ].map(([label, value, tone]) => (
          <div
            key={String(label)}
            className="rounded-2xl border border-slate-200 bg-slate-50 p-4"
          >
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
              {label}
            </p>
            <p className={`mt-2 text-2xl font-semibold ${tone}`}>{value}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-end">
        <div className="flex rounded-xl border border-slate-200 bg-slate-50 p-1">
          {(
            [
              ["mapped", "Mapped", mappedListCount],
              ["unresolved", "Unresolved", unresolvedListCount],
            ] as const
          ).map(([status, label, count]) => (
            <button
              key={status}
              type="button"
              onClick={() => selectStatus(status)}
              className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
                selectedStatus === status
                  ? "bg-white text-violet-700 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {label} <span className="ml-1 text-xs">({count})</span>
            </button>
          ))}
        </div>
        <select
          value={selectedIssue}
          onChange={(event) => {
            setSelectedIssue(event.target.value);
            setSelectedChangeId("");
          }}
          className="min-w-0 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 lg:max-w-sm"
        >
          <option value="all">All pull requests</option>
          {payload.issues.map((issue) => (
            <option key={issue.issueNumber} value={issue.issueNumber}>
              PR #{issue.issueNumber} · {issue.title}
            </option>
          ))}
        </select>
        <input
          type="search"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setSelectedChangeId("");
          }}
          placeholder="Search function, file, commit, ID, or mapping reason"
          className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-violet-400"
        />
      </div>

      <div className="mt-6 grid gap-5 xl:grid-cols-[minmax(280px,0.75fr)_minmax(0,2.25fr)]">
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
          <div className="flex items-center justify-between px-1 pb-3">
            <h3 className="text-sm font-semibold text-slate-950">
              Change instances · {selectedStatus}
            </h3>
            <span className="text-xs text-slate-500">
              {filteredChangeItems.length} result
            </span>
          </div>
          <div className="max-h-[900px] space-y-2 overflow-y-auto pr-1">
            {filteredChangeItems.slice(0, 150).map((item) => {
              const change = item.representative;
              const active = selectedChange?.changeId === change.changeId;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setSelectedChangeId(change.changeId)}
                  className={`w-full rounded-xl border p-3 text-left transition ${
                    active
                      ? "border-violet-300 bg-violet-50 shadow-sm"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="break-words text-sm font-semibold text-slate-900">
                      {change.functionName || "Unresolved file"}
                    </p>
                    <span
                      className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusTone(selectedStatus)}`}
                    >
                      {selectedStatus}
                    </span>
                  </div>
                  <p className="mt-2 break-all text-[11px] leading-4 text-slate-500">
                    {change.filePath}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[11px] text-slate-500">
                      PR #{change.pullRequestNumber} ·{" "}
                      {shortSha(change.commitSha)}
                    </p>
                    <span
                      title={`${item.changeCount} distinct commit changes in this chronology`}
                      className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700"
                    >
                      {item.changeCount}{" "}
                      {item.changeCount === 1 ? "change" : "changes"}
                    </span>
                  </div>
                </button>
              );
            })}
            {filteredChangeItems.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white p-5 text-center text-sm text-slate-500">
                Tidak ada change instance yang cocok dengan tab dan pencarian
                saat ini.
              </div>
            ) : null}
          </div>
        </div>

        <div className="min-w-0">
          {selectedChange ? (
            <ChangeDetail
              key={selectedItem?.key || selectedChange.changeId}
              change={selectedChange}
              lineage={selectedLineage}
              groupedChanges={selectedItem?.changes || [selectedChange]}
              payload={payload}
              summaryIndex={summaryIndex}
              onNavigateTimeline={onNavigateTimeline}
            />
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-sm text-slate-500">
              Pilih change instance untuk melihat lokasi file, kronologi commit,
              kode before-after, dan rationale.
            </div>
          )}
        </div>
      </div>

    </section>
  );
}
