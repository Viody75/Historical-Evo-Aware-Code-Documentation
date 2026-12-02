import { readFile } from "node:fs/promises";
import path from "node:path";

import { RationaleEvaluationService } from "../app/history-viewer/server/RationaleEvaluationService.ts";

const root = process.cwd();
const snapshotId =
  process.argv[2] || "vercel-next-js-2026-12-01T17-09-21-464Z";
const snapshotDir = path.join(root, "storage", "history-snapshots", snapshotId);

async function readJson(relativePath) {
  return JSON.parse(await readFile(path.join(snapshotDir, relativePath), "utf8"));
}

const [payload, summaryIndex] = await Promise.all([
  readJson("history/history.json"),
  readJson("history/summary/index.json"),
]);
const snapshot = { id: snapshotId, snapshotDir };
const service = new RationaleEvaluationService();
const groundTruth = service.createGroundTruthDraft(
  snapshot,
  payload,
  summaryIndex,
);
const generatedComparison = service.createGeneratedComparison(
  snapshot,
  summaryIndex,
);
const artifact = await service.run({
  snapshot,
  payload,
  summaryIndex,
  groundTruth,
  generatedComparison,
});

console.log(
  JSON.stringify(
    {
      snapshotId,
      evaluationSchemaVersion: artifact.evaluationSchemaVersion,
      generatedAt: artifact.generatedAt,
      metricEngine: artifact.metrics?.metricEngine,
      encoder: artifact.metrics?.runtime?.encoder,
      packageVersions: artifact.metrics?.runtime?.packages,
      aggregate: artifact.metrics?.aggregate,
    },
    null,
    2,
  ),
);
