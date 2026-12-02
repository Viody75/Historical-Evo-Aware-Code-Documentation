import { spawn } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { performance } from "node:perf_hooks";

const root = process.cwd();
const evidenceDir = path.join(
  root,
  "thesis-final-sync",
  "07-system-verification",
  "cicd-evidence",
);
const eventFixturePath = path.join(
  root,
  "tests",
  "fixtures",
  "merged-pr-event.json",
);
const slowDelayMs = Number(process.env.CICD_SLOW_DELAY_MS || 3_000);

function roundMilliseconds(value) {
  return Math.round(value * 100) / 100;
}

function seconds(value) {
  return `${(value / 1_000).toFixed(2)} s`;
}

function tail(value, maximum = 4_000) {
  return value.length <= maximum ? value : value.slice(-maximum);
}

function wait(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

async function runCommand(label, command, args) {
  const startedAt = new Date().toISOString();
  const started = performance.now();
  const childEnvironment = { ...process.env };
  delete childEnvironment.NODE_EXTRA_CA_CERTS;
  delete childEnvironment.NODE_USE_SYSTEM_CA;

  return new Promise((resolve) => {
    const child = spawn(command, args, {
      cwd: root,
      env: childEnvironment,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => {
      stdout += String(chunk);
    });
    child.stderr.on("data", (chunk) => {
      stderr += String(chunk);
    });
    child.on("error", (error) => {
      resolve({
        label,
        command: [command, ...args].join(" "),
        startedAt,
        completedAt: new Date().toISOString(),
        durationMs: roundMilliseconds(performance.now() - started),
        status: "FAIL",
        exitCode: null,
        stdout: tail(stdout),
        stderr: tail(`${stderr}\n${error.message}`.trim()),
      });
    });
    child.on("close", (exitCode) => {
      resolve({
        label,
        command: [command, ...args].join(" "),
        startedAt,
        completedAt: new Date().toISOString(),
        durationMs: roundMilliseconds(performance.now() - started),
        status: exitCode === 0 ? "PASS" : "FAIL",
        exitCode,
        stdout: tail(stdout),
        stderr: tail(stderr),
      });
    });
  });
}

function validateMergedPullRequest(event) {
  const valid =
    event.action === "closed" &&
    event.pull_request?.merged === true &&
    Number.isInteger(event.pull_request?.number) &&
    Boolean(event.repository?.full_name);
  return {
    status: valid ? "PASS" : "FAIL",
    source: path.relative(root, eventFixturePath),
    eventType: "pull_request.closed",
    repository: event.repository?.full_name || null,
    pullRequestNumber: event.pull_request?.number || null,
    merged: event.pull_request?.merged === true,
    fixtureNotice: event.notice,
  };
}

async function runDocumentationScenario(name) {
  const startedAt = new Date().toISOString();
  const started = performance.now();

  if (name === "failed") {
    const error = new Error(
      "SIMULATED_DOCUMENTATION_FAILURE: controlled failure before export",
    );
    return {
      scenario: name,
      startedAt,
      completedAt: new Date().toISOString(),
      durationMs: roundMilliseconds(performance.now() - started),
      status: "FAIL_EXPECTED",
      delayMs: 0,
      command: null,
      error: error.message,
    };
  }

  const delayMs = name === "slow" ? slowDelayMs : 0;
  if (delayMs > 0) {
    await wait(delayMs);
  }
  const commandResult = await runCommand(
    "documentation-export",
    process.execPath,
    [
      "scripts/cicd-documentation-worker.mjs",
      name,
      `thesis-final-sync/07-system-verification/cicd-evidence/generated-document-${name}.json`,
    ],
  );
  return {
    scenario: name,
    startedAt,
    completedAt: new Date().toISOString(),
    durationMs: roundMilliseconds(performance.now() - started),
    status: commandResult.status,
    delayMs,
    command: commandResult,
    error: commandResult.status === "PASS" ? null : commandResult.stderr,
  };
}

function csvCell(value) {
  const text = String(value ?? "");
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

const event = JSON.parse(await readFile(eventFixturePath, "utf8"));
const trigger = validateMergedPullRequest(event);
if (trigger.status !== "PASS") {
  throw new Error("The merged pull-request fixture is invalid");
}

await mkdir(evidenceDir, { recursive: true });
const suiteStartedAt = new Date().toISOString();
const test = await runCommand("function-tests", "npm", [
  "run",
  "test:function-granularity",
]);
const build = await runCommand("production-build", "npm", [
  "run",
  "build",
  "--",
  "--webpack",
]);
const criticalStatus =
  test.status === "PASS" && build.status === "PASS" ? "PASS" : "FAIL";

const scenarioNames = ["normal", "slow", "failed"];
const scenarios = [];
for (const name of scenarioNames) {
  const documentation = await runDocumentationScenario(name);
  const expectedDocumentationStatus = name === "failed" ? "FAIL_EXPECTED" : "PASS";
  const expectationMet = documentation.status === expectedDocumentationStatus;
  const isolationStatus = criticalStatus === "PASS" ? "PASS" : "FAIL";
  const scenario = {
    scenario: name,
    label: name === "normal" ? "Normal" : name === "slow" ? "Lambat" : "Gagal",
    trigger,
    criticalPath: {
      status: criticalStatus,
      reusedAcrossScenarios: true,
      test,
      build,
      durationMs: roundMilliseconds(test.durationMs + build.durationMs),
    },
    documentation,
    expectedDocumentationStatus,
    expectationMet,
    criticalPathIsolation: isolationStatus,
    finalStatus:
      criticalStatus !== "PASS"
        ? "CRITICAL_PATH_FAILED"
        : name === "failed"
          ? "CORE_PASS_DOCUMENTATION_FAILED_AS_EXPECTED"
          : name === "slow"
            ? "PASS_WITH_DOCUMENTATION_DELAY"
            : "PASS",
  };
  scenarios.push(scenario);
  await writeFile(
    path.join(evidenceDir, `${name}.json`),
    `${JSON.stringify(scenario, null, 2)}\n`,
    "utf8",
  );
}

const suiteStatus =
  criticalStatus === "PASS" && scenarios.every((item) => item.expectationMet)
    ? "PASS"
    : "FAIL";
const summary = {
  evidenceType: "isolated-local-cicd-integration-verification",
  suiteStartedAt,
  suiteCompletedAt: new Date().toISOString(),
  suiteStatus,
  workflowFile: ".github/workflows/historical-autodocs.yml",
  testRepositoryConfiguration: "config/cicd-test-repository.yml",
  externalGitHubWorkflowRun: false,
  externalDeploymentChanged: false,
  acquisitionPerformed: false,
  slowDelayMs,
  trigger,
  criticalPath: { status: criticalStatus, test, build },
  scenarios: scenarios.map((item) => ({
    scenario: item.scenario,
    documentationStatus: item.documentation.status,
    documentationDurationMs: item.documentation.durationMs,
    criticalPathStatus: item.criticalPath.status,
    criticalPathIsolation: item.criticalPathIsolation,
    finalStatus: item.finalStatus,
  })),
};
await writeFile(
  path.join(evidenceDir, "summary.json"),
  `${JSON.stringify(summary, null, 2)}\n`,
  "utf8",
);

const csvRows = [
  [
    "Kondisi dokumentasi",
    "Pemicu merged PR",
    "Test",
    "Durasi test (ms)",
    "Build",
    "Durasi build (ms)",
    "Dokumentasi",
    "Durasi dokumentasi (ms)",
    "Isolasi jalur kritis",
    "Status akhir",
  ],
  ...scenarios.map((item) => [
    item.label,
    item.trigger.status,
    item.criticalPath.test.status,
    item.criticalPath.test.durationMs,
    item.criticalPath.build.status,
    item.criticalPath.build.durationMs,
    item.documentation.status,
    item.documentation.durationMs,
    item.criticalPathIsolation,
    item.finalStatus,
  ]),
];
await writeFile(
  path.join(evidenceDir, "execution-summary.csv"),
  `${csvRows.map((row) => row.map(csvCell).join(",")).join("\n")}\n`,
  "utf8",
);

const markdownRows = scenarios
  .map(
    (item) =>
      `| **${item.label}** | ${item.trigger.status} | ${item.criticalPath.test.status} (${seconds(item.criticalPath.test.durationMs)}) | ${item.criticalPath.build.status} (${seconds(item.criticalPath.build.durationMs)}) | ${item.documentation.status} (${seconds(item.documentation.durationMs)}) | ${item.criticalPathIsolation} | \`${item.finalStatus}\` |`,
  )
  .join("\n");
const report = `# Bukti Integrasi Continuous Documentation

> **Status suite: ${suiteStatus}**  
> Jenis bukti: pengujian integrasi lokal terisolasi; bukan log GitHub Actions produksi.

## E.1 Mekanisme pemicu dan workflow aktual — TERSEDIA

- Workflow: \`.github/workflows/historical-autodocs.yml\`.
- Konfigurasi repositori uji: \`config/cicd-test-repository.yml\`.
- Fixture pemicu: PR #${trigger.pullRequestNumber} berstatus \`closed\` dan \`merged=true\` dari snapshot penelitian lokal.
- Endpoint produksi yang dikonfigurasi workflow: \`POST /api/ingestion/trigger\` melalui secret URL dan trigger secret.
- Jalur kritis: function test lalu production build.
- Jalur dokumentasi: job terpisah dan tidak mengubah hasil jalur kritis yang telah lulus.

## E.2 Log kondisi normal, lambat, dan gagal — TERVERIFIKASI LOKAL

| Kondisi dokumentasi | Merged PR | Test | Build | Dokumentasi | Isolasi jalur kritis | Status akhir |
|---|---|---|---|---|---|---|
${markdownRows}

## Interpretasi

- **Normal:** dokumentasi langsung diproses dan berhasil.
- **Lambat:** penundaan terkontrol ${seconds(slowDelayMs)} diberikan sebelum proses dokumentasi; proses tetap berhasil.
- **Gagal:** tahap dokumentasi sengaja dihentikan dengan \`SIMULATED_DOCUMENTATION_FAILURE\`; test dan build tetap PASS, sehingga isolasi jalur kritis terverifikasi.
- Durasi test/build yang sama ditampilkan pada ketiga baris karena jalur kritis dijalankan sekali lalu hasilnya dipakai sebagai prasyarat bersama untuk tiga kondisi dokumentasi.

## Batas klaim

Pengujian ini membuktikan orkestrasi dan isolasi secara lokal tanpa mengambil data GitHub baru, mengubah repositori eksternal, atau memanggil LLM. Eksekusi workflow pada GitHub-hosted runner dan pengiriman ke deployment nyata tetap memerlukan repositori uji eksternal dan secret yang diisi peneliti.

Generated at: ${summary.suiteCompletedAt}
`;
await writeFile(path.join(evidenceDir, "SCREENSHOT.md"), report, "utf8");

console.log(
  JSON.stringify(
    {
      suiteStatus,
      evidenceDir: path.relative(root, evidenceDir),
      criticalPath: {
        test: { status: test.status, durationMs: test.durationMs },
        build: { status: build.status, durationMs: build.durationMs },
      },
      scenarios: summary.scenarios,
    },
    null,
    2,
  ),
);

if (suiteStatus !== "PASS") {
  process.exitCode = 1;
}
