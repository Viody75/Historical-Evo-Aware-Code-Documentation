import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const scenario = process.argv[2];
const output = process.argv[3];

if (!scenario || !output) {
  throw new Error(
    "Usage: node scripts/cicd-documentation-worker.mjs <scenario> <output>",
  );
}

const fixturePath = path.join(root, "tests", "fixtures", "merged-pr-event.json");
const event = JSON.parse(await readFile(fixturePath, "utf8"));
if (event.action !== "closed" || event.pull_request?.merged !== true) {
  throw new Error("Documentation worker requires a merged pull-request event");
}

const artifact = {
  artifactType: "isolated-continuous-documentation-output",
  scenario,
  generatedAt: new Date().toISOString(),
  repository: event.repository.full_name,
  pullRequestNumber: event.pull_request.number,
  trigger: "pull_request.closed + merged=true",
  stages: [
    "trigger accepted",
    "historical processing requested",
    "documentation artifact emitted",
  ],
  evidenceBoundary:
    "This fixture verifies CI orchestration only; it does not reacquire GitHub data or call the LLM.",
};

const target = path.resolve(root, output);
await mkdir(path.dirname(target), { recursive: true });
await writeFile(target, `${JSON.stringify(artifact, null, 2)}\n`, "utf8");
console.log(JSON.stringify(artifact));
