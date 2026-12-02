import type {
  Commit,
  CommitDetailsResponse,
  DiscussionComment,
  GitHubDebugStatus,
  HistoricalExportPayload,
  Issue,
  ParsedPullRequest,
  ParsedRepo,
  PullRequestDetailsResponse,
  PullRequestFileResponse,
  SearchIssuesResponse,
  SnapshotQuantitativeTestingArtifact,
  SnapshotRecord,
  SnapshotRepoFileContent,
  SnapshotRepoFileEntry,
  SnapshotSummaryArtifacts,
} from "@/app/history-viewer/types";

export class GitHubHistoryApi {
  constructor(private readonly repoName: string) {}

  static parseRepoUrl(url: string): ParsedRepo {
    const parsedUrl = new URL(url);
    if (parsedUrl.hostname !== "github.com") {
      throw new Error("Please enter a valid GitHub URL");
    }

    const pathParts = parsedUrl.pathname.split("/").filter(Boolean);
    if (pathParts.length < 2) {
      throw new Error("Invalid GitHub repo URL");
    }

    return {
      owner: pathParts[0],
      repo: pathParts[1],
    };
  }

  static parsePullRequestUrl(url: string): ParsedPullRequest {
    let parsedUrl: URL;

    try {
      parsedUrl = new URL(url);
    } catch {
      throw new Error("Masukkan URL Pull Request GitHub yang valid");
    }

    if (parsedUrl.hostname !== "github.com") {
      throw new Error("URL Pull Request harus berasal dari github.com");
    }

    const pathParts = parsedUrl.pathname.split("/").filter(Boolean);
    const pullNumber = Number(pathParts[3]);
    if (
      pathParts.length !== 4 ||
      pathParts[2] !== "pull" ||
      !Number.isSafeInteger(pullNumber) ||
      pullNumber <= 0
    ) {
      throw new Error(
        "Format URL harus seperti https://github.com/owner/repo/pull/123",
      );
    }

    return {
      owner: pathParts[0],
      repo: pathParts[1],
      pullNumber,
    };
  }

  static createProxyUrl(endpoint: string, accept?: string): string {
    const params = new URLSearchParams({
      endpoint,
    });

    if (accept) {
      params.set("accept", accept);
    }

    return `/api/github?${params.toString()}`;
  }

  static endpointFromUrl(githubUrl: string): string {
    const parsed = new URL(githubUrl);
    return `${parsed.pathname}${parsed.search}`;
  }

  static async fetchJson<T>(url: string): Promise<T> {
    const res = await fetch(url);
    const contentType = res.headers.get("content-type") || "";
    const rawBody = await res.text();

    let data: unknown = null;

    if (rawBody.trim().length > 0) {
      if (contentType.includes("application/json")) {
        try {
          data = JSON.parse(rawBody);
        } catch {
          throw new Error("Received malformed JSON from GitHub proxy");
        }
      } else {
        data = rawBody;
      }
    }

    if (!res.ok) {
      const message =
        data &&
        typeof data === "object" &&
        "message" in data &&
        typeof data.message === "string"
          ? data.message
          : typeof data === "string" && data.trim().length > 0
            ? data
            : res.statusText || "GitHub API error";
      throw new Error(message);
    }

    if (data === null) {
      throw new Error("GitHub proxy returned an empty response body");
    }

    return data as T;
  }

  static async fetchDebugStatus(): Promise<GitHubDebugStatus> {
    return this.fetchJson<GitHubDebugStatus>("/api/github/debug");
  }

  static async fetchSnapshots(): Promise<SnapshotRecord[]> {
    return this.fetchJson<SnapshotRecord[]>("/api/history-snapshots");
  }

  static async createSnapshot(input: {
    repoName: string;
    branchRef: string;
    payload: HistoricalExportPayload;
  }): Promise<SnapshotRecord> {
    const response = await fetch("/api/history-snapshots", {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify(input),
    });

    if (!response.ok) {
      const data = (await response.json().catch(() => null)) as
        | { message?: string }
        | null;
      throw new Error(data?.message || "Failed to create snapshot");
    }

    return (await response.json()) as SnapshotRecord;
  }

  static async fetchSnapshotRepoFiles(
    snapshotId: string,
  ): Promise<SnapshotRepoFileEntry[]> {
    return this.fetchJson<SnapshotRepoFileEntry[]>(
      `/api/history-snapshots/${snapshotId}/repo`,
    );
  }

  static async fetchSnapshotRepoFileContent(
    snapshotId: string,
    filePath: string,
  ): Promise<SnapshotRepoFileContent> {
    return this.fetchJson<SnapshotRepoFileContent>(
      `/api/history-snapshots/${snapshotId}/repo/file?path=${encodeURIComponent(filePath)}`,
    );
  }

  static async fetchSnapshotSummaryArtifacts(snapshotId: string): Promise<
    SnapshotSummaryArtifacts & {
      defaultModel: string;
    }
  > {
    return this.fetchJson<
      SnapshotSummaryArtifacts & {
        defaultModel: string;
      }
    >(`/api/history-snapshots/${snapshotId}/summary`);
  }

  static async generateSnapshotSummaries(input: {
    snapshotId: string;
    apiKey?: string;
    model?: string;
    forceRegenerate?: boolean;
  }): Promise<
    SnapshotSummaryArtifacts & {
      defaultModel: string;
    }
  > {
    const response = await fetch(`/api/history-snapshots/${input.snapshotId}/summary`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify({
        apiKey: input.apiKey,
        model: input.model,
        forceRegenerate: input.forceRegenerate,
      }),
    });

    if (!response.ok) {
      const data = (await response.json().catch(() => null)) as
        | { message?: string }
        | null;
      throw new Error(data?.message || "Failed to generate snapshot summaries");
    }

    return (await response.json()) as SnapshotSummaryArtifacts & {
      defaultModel: string;
    };
  }

  static async fetchSnapshotQuantitativeTesting(
    snapshotId: string,
  ): Promise<SnapshotQuantitativeTestingArtifact> {
    return this.fetchJson<SnapshotQuantitativeTestingArtifact>(
      `/api/history-snapshots/${snapshotId}/evaluation`,
    );
  }

  static async runSnapshotQuantitativeTesting(input: {
    snapshotId: string;
    groundTruth: Record<string, unknown>;
    generatedComparison: Record<string, unknown>;
  }): Promise<SnapshotQuantitativeTestingArtifact> {
    const response = await fetch(
      `/api/history-snapshots/${input.snapshotId}/evaluation`,
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify({
          groundTruth: input.groundTruth,
          generatedComparison: input.generatedComparison,
        }),
      },
    );

    if (!response.ok) {
      const data = (await response.json().catch(() => null)) as
        | { message?: string }
        | null;
      throw new Error(data?.message || "Failed to run quantitative testing");
    }

    return (await response.json()) as SnapshotQuantitativeTestingArtifact;
  }

  static async indexSnapshotForRag(input: {
    snapshotId: string;
    ingestionSecret?: string;
  }): Promise<{
    ok: boolean;
    repo: string;
    snapshotId: string;
    indexedDocuments: number;
  }> {
    const response = await fetch("/api/rag/index", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(input.ingestionSecret
          ? { "x-ingestion-secret": input.ingestionSecret }
          : {}),
      },
      body: JSON.stringify({ snapshotId: input.snapshotId }),
    });

    if (!response.ok) {
      const data = (await response.json().catch(() => null)) as
        | { message?: string }
        | null;
      throw new Error(data?.message || "Failed to index snapshot for RAG");
    }

    return (await response.json()) as {
      ok: boolean;
      repo: string;
      snapshotId: string;
      indexedDocuments: number;
    };
  }

  static async fetchIssues(
    owner: string,
    repo: string,
    page: number,
  ): Promise<Issue[]> {
    return this.fetchJson<Issue[]>(
      this.createProxyUrl(
        `/repos/${owner}/${repo}/issues?state=all&sort=created&direction=desc&per_page=5&page=${page}`,
        "application/vnd.github.full+json",
      ),
    );
  }

  static async fetchIssue(
    owner: string,
    repo: string,
    issueNumber: number,
  ): Promise<Issue> {
    return this.fetchJson<Issue>(
      this.createProxyUrl(
        `/repos/${owner}/${repo}/issues/${issueNumber}`,
        "application/vnd.github.full+json",
      ),
    );
  }

  static async fetchMergedPullRequestsByDateRange(
    owner: string,
    repo: string,
    page: number,
    dateFrom: string,
    dateTo: string,
    perPage = 5,
  ): Promise<SearchIssuesResponse> {
    const query = [
      `repo:${owner}/${repo}`,
      "is:pr",
      "is:merged",
      `merged:${dateFrom}..${dateTo}`,
    ].join(" ");

    return this.fetchJson<SearchIssuesResponse>(
      this.createProxyUrl(
        `/search/issues?q=${encodeURIComponent(query)}&sort=updated&order=desc&per_page=${perPage}&page=${page}`,
        "application/vnd.github.full+json",
      ),
    );
  }

  fetchCommitDiff(commitSha: string): Promise<CommitDetailsResponse> {
    return GitHubHistoryApi.fetchJson<CommitDetailsResponse>(
      GitHubHistoryApi.createProxyUrl(`/repos/${this.repoName}/commits/${commitSha}`),
    );
  }

  fetchIssueComments(commentsUrl: string): Promise<DiscussionComment[]> {
    return GitHubHistoryApi.fetchJson<DiscussionComment[]>(
      GitHubHistoryApi.createProxyUrl(
        GitHubHistoryApi.endpointFromUrl(`${commentsUrl}?per_page=100`),
        "application/vnd.github.full+json",
      ),
    );
  }

  fetchReviewComments(issueNumber: number): Promise<DiscussionComment[]> {
    return GitHubHistoryApi.fetchJson<DiscussionComment[]>(
      GitHubHistoryApi.createProxyUrl(
        `/repos/${this.repoName}/pulls/${issueNumber}/comments?per_page=100`,
        "application/vnd.github.full+json",
      ),
    );
  }

  fetchPullRequestCommits(issueNumber: number): Promise<Commit[]> {
    return GitHubHistoryApi.fetchJson<Commit[]>(
      GitHubHistoryApi.createProxyUrl(
        `/repos/${this.repoName}/pulls/${issueNumber}/commits?per_page=5`,
      ),
    );
  }

  fetchPullRequestDetails(issueNumber: number): Promise<PullRequestDetailsResponse> {
    return GitHubHistoryApi.fetchJson<PullRequestDetailsResponse>(
      GitHubHistoryApi.createProxyUrl(`/repos/${this.repoName}/pulls/${issueNumber}`),
    );
  }

  fetchPullRequestFiles(issueNumber: number): Promise<PullRequestFileResponse[]> {
    return GitHubHistoryApi.fetchJson<PullRequestFileResponse[]>(
      GitHubHistoryApi.createProxyUrl(
        `/repos/${this.repoName}/pulls/${issueNumber}/files?per_page=100`,
      ),
    );
  }

}
