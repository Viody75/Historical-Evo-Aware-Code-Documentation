export interface Commit {
  sha: string;
  commit: {
    message: string;
    author: {
      name: string;
      date: string;
    };
  };
  html_url: string;
}

export interface DiscussionComment {
  id: number;
  user: {
    login: string;
  };
  body: string;
  body_html?: string;
  created_at: string;
  html_url?: string;
  path?: string;
  commit_id?: string;
  original_commit_id?: string;
  diff_hunk?: string;
  line?: number | null;
  original_line?: number | null;
  side?: "LEFT" | "RIGHT" | null;
}

export interface Issue {
  number: number;
  title: string;
  body: string;
  body_html?: string;
  html_url: string;
  comments_url: string;
  created_at: string;
  pull_request?: {
    url: string;
    merged_at?: string | null;
  };
}

export interface Diff {
  filename: string;
  patch: string;
}

export interface PullRequestInfo {
  baseRef: string;
  headRef: string;
}

export interface PullRequestFile extends Diff {
  status: string;
}

export interface CommitWithDiff extends Commit {
  diffs: Diff[];
}

export interface CommitDetailsResponse {
  files?: Diff[];
}

export interface IssueWithCommits extends Issue {
  commits: CommitWithDiff[];
  comments: DiscussionComment[];
  reviewComments: DiscussionComment[];
  detailsLoaded: boolean;
  prInfo?: PullRequestInfo;
  changedFiles: PullRequestFile[];
}

export interface HistoricalDiscussionEntry {
  id: number;
  type: "issue_comment" | "review_comment";
  author: string;
  createdAt: string;
  url?: string;
  body: string;
  path?: string;
  commitSha?: string;
  originalCommitSha?: string;
  diffHunk?: string;
  line?: number | null;
  originalLine?: number | null;
  side?: "LEFT" | "RIGHT" | null;
}

export interface HistoricalCommitEntry {
  sha: string;
  message: string;
  author: string;
  committedAt: string;
  url: string;
  codeChanges: Diff[];
}

export interface HistoricalIssueEntry {
  issueNumber: number;
  title: string;
  url: string;
  createdAt: string;
  summary: string | null;
  discussion: HistoricalDiscussionEntry[];
  commits: HistoricalCommitEntry[];
}

export interface HistoricalExportPayload {
  repo: string;
  fetchedAt: string;
  exportType: "historical-evolution";
  description: string;
  issues: HistoricalIssueEntry[];
}

export interface GitHubDebugStatus {
  authenticated: boolean;
  envConfigured: boolean;
  rateLimit: {
    limit: number;
    remaining: number;
    used: number;
    resetAt: string;
  };
}

export interface PullRequestDetailsResponse {
  base: {
    ref: string;
  };
  head: {
    ref: string;
  };
  merged_at?: string | null;
}

export interface PullRequestFileResponse {
  filename: string;
  patch?: string;
  status: string;
}

export interface DiffRow {
  kind: "context" | "delete" | "add";
  beforeLineNumber: number | null;
  afterLineNumber: number | null;
  beforeText: string;
  afterText: string;
}

export interface FileTreeNode {
  name: string;
  path: string;
  type: "folder" | "file";
  file?: PullRequestFile;
  children: FileTreeNode[];
}

export interface ParsedRepo {
  owner: string;
  repo: string;
}

export interface ParsedPullRequest extends ParsedRepo {
  pullNumber: number;
}

export interface SearchIssuesResponse {
  total_count: number;
  incomplete_results: boolean;
  items: Issue[];
}

export interface SnapshotRecord {
  id: string;
  repoName: string;
  requestedBranchRef: string;
  storedBranchRef: string;
  createdAt: string;
  snapshotDir: string;
  historyFile: string;
  repoDir: string;
}

export type IngestionMode = "backfill" | "forward" | "issue";

export interface IngestionRunRecord {
  id: string;
  repo: string;
  mode: IngestionMode;
  status: "running" | "completed" | "failed";
  startedAt: string;
  completedAt?: string;
  batchSize: number;
  issueNumbers: number[];
  snapshotId?: string;
  generatedSummary: boolean;
  message?: string;
  error?: string;
}

export interface RepoIngestionManifest {
  repo: string;
  createdAt: string;
  updatedAt: string;
  batchSize: number;
  processedIssueNumbers: number[];
  totalIssues: number;
  latestSnapshotId?: string;
  backfill: {
    page: number;
    hasMore: boolean;
  };
  forward: {
    lastMergedAt: string | null;
  };
  runs: IngestionRunRecord[];
}

export interface SnapshotRepoFileEntry {
  path: string;
  size: number;
}

export interface SnapshotRepoFileContent {
  path: string;
  content: string;
  isBinary: boolean;
}

export interface SnapshotNavigationTarget {
  issueNumber?: number;
  commitSha?: string;
  filePath?: string;
  label?: string;
}

export type TreeNodeKind =
  | "root"
  | "issues"
  | "issue"
  | "group"
  | "discussion"
  | "commit"
  | "change"
  | "rationale";

export interface HistoryTreeNode {
  id: string;
  label: string;
  kind: TreeNodeKind;
  meta?: string;
  detail?: string;
  target?: SnapshotNavigationTarget;
  children: HistoryTreeNode[];
}

export interface SummaryWhatChangedEntry {
  change: string;
  rationale: string;
  relatedCommitIds: string[];
  evidenceRefs: string[];
  evidenceSource:
    | "discussion"
    | "commit_message"
    | "patch_excerpt"
    | "inferred";
}

export interface SummaryDiscussionNarrative {
  narrative: string;
  outcome: string;
  participants: string[];
  evidenceRefs: string[];
  relatedCommitIds: string[];
}

export type SummaryChangeAspect =
  | "logic"
  | "algorithm"
  | "struktur kode"
  | "behavior"
  | "functions";

export type SummaryChangeSignificance = "None" | "Low" | "Medium" | "Crucial";

export type SummaryChangeGroup =
  | "body.conditions"
  | "body.statements"
  | "body.comments"
  | "declaration.classes"
  | "declaration.interfaces"
  | "declaration.parameters"
  | "declaration.returnTypes";

export type SummaryChangeKind =
  | "Comment insert/delete"
  | "Comment update"
  | "Class insert/delete"
  | "Class update"
  | "Control structure condition"
  | "Else-part delete"
  | "Else-part insert"
  | "Interface insert/delete"
  | "Interface update"
  | "Loop condition"
  | "Parameter insert/delete"
  | "Parameter ordering change"
  | "Parameter renaming"
  | "Parameter type change"
  | "Return type insert/delete"
  | "Return type update"
  | "Statement insert/delete"
  | "Statement ordering change"
  | "Statement parent change"
  | "Statement update";

export type FunctionMappingStatus =
  | "mapped"
  | "outside_function"
  | "unresolved";

export type FunctionDetectionConfidence =
  | "high"
  | "medium"
  | "low"
  | "unresolved";

export type FunctionKind =
  | "function"
  | "method"
  | "arrow_function"
  | "constructor"
  | "callable";

export type FunctionEvidenceScope =
  | "pull_request"
  | "commit"
  | "file"
  | "function"
  | "diff_hunk";

export interface FunctionPatchHunk {
  hunkIndex: number;
  header: string;
  beforeStart: number;
  beforeEnd: number;
  afterStart: number;
  afterEnd: number;
  addedLines: number;
  deletedLines: number;
  evidenceRef: string;
}

export interface FunctionIdentityRecord {
  functionId: string;
  repository: string;
  functionName: string;
  qualifiedName: string;
  currentFilePath: string;
  functionKind: FunctionKind;
}

export interface FunctionVersionRecord {
  versionId: string;
  functionId: string;
  commitSha: string;
  side: "before" | "after";
  filePath: string;
  signature: string;
  startLine: number;
  endLine: number;
  rangeSource: "signature_line" | "hunk_estimate";
  snippet: string;
  detectionMethod: string;
}

/**
 * Deterministic, patch-based representation of one changed code scope.
 * A null functionId is intentional for non-function or unresolved changes.
 */
export interface FunctionChangeInstance {
  changeId: string;
  repository: string;
  pullRequestNumber: number;
  commitSha: string;
  committedAt: string;
  parentCommitSha: null;
  filePath: string;
  functionId: string | null;
  beforeVersionId: string | null;
  afterVersionId: string | null;
  functionName: string | null;
  qualifiedName: string | null;
  signature: string | null;
  functionKind: FunctionKind | null;
  identity: FunctionIdentityRecord | null;
  beforeVersion: FunctionVersionRecord | null;
  afterVersion: FunctionVersionRecord | null;
  mappingStatus: FunctionMappingStatus;
  confidence: FunctionDetectionConfidence;
  detectionMethod: string;
  startLine: number | null;
  endLine: number | null;
  rangeSource: "signature_line" | "hunk_estimate" | "unavailable";
  affectedHunks: FunctionPatchHunk[];
  beforeSnippet: string;
  afterSnippet: string;
  evidenceRefs: string[];
  evidenceScope: FunctionEvidenceScope;
  lineageStatus: "supported_same_path_and_name" | "not_applicable" | "unresolved";
}

export interface FunctionLineageRecord {
  functionId: string;
  identity: FunctionIdentityRecord;
  firstSeenAt: string;
  lastSeenAt: string;
  pullRequestNumbers: number[];
  versions: FunctionVersionRecord[];
  changes: FunctionChangeInstance[];
}

export interface FunctionScopedChangeMetadata {
  changeId?: string;
  functionId?: string | null;
  beforeVersionId?: string | null;
  afterVersionId?: string | null;
  functionName?: string | null;
  functionSignature?: string | null;
  functionKind?: FunctionKind | null;
  mappingStatus?: FunctionMappingStatus;
  confidence?: FunctionDetectionConfidence;
  detectionMethod?: string;
  affectedFile?: string;
  affectedHunks?: FunctionPatchHunk[];
  evidenceScope?: FunctionEvidenceScope;
  beforeSnippet?: string;
  afterSnippet?: string;
}

export interface SummaryChangeContrastEntry
  extends FunctionScopedChangeMetadata {
  change: SummaryChangeKind;
  significance: SummaryChangeSignificance;
  group?: SummaryChangeGroup;
  aspect?: SummaryChangeAspect;
  before: string;
  after: string;
  rationale: string;
  reason?: string;
  relatedCommitIds: string[];
  evidenceRefs: string[];
  evidenceSource:
    | "discussion"
    | "commit_message"
    | "patch_excerpt"
    | "inferred";
  rationaleEvidenceRefs?: string[];
  rationaleEvidenceSource?:
    | "discussion"
    | "commit_message"
    | "patch_excerpt"
    | "inferred";
  rationaleEvidenceScope?: FunctionEvidenceScope | "unresolved";
}

export interface SummaryChangeContrastSeed
  extends FunctionScopedChangeMetadata {
  change: SummaryChangeKind;
  significance: SummaryChangeSignificance;
  group: SummaryChangeGroup;
  aspect?: SummaryChangeAspect;
  reason: string;
  relatedCommitIds: string[];
  evidenceRefs: string[];
  evidenceSource:
    | "discussion"
    | "commit_message"
    | "patch_excerpt"
    | "inferred";
}

export type SummarySignificanceFlag = SummaryChangeContrastSeed;

export interface StoredSummarySignificanceFlag extends SummarySignificanceFlag {
  repo: string;
  issueNumber: number;
  snapshotId: string | null;
}

export interface SummaryChangeSize {
  level: "small" | "medium" | "large" | "kecil" | "sedang" | "besar";
  rationale: string;
}

export interface GeneratedIssueSummary {
  issueNumber: number;
  title: string;
  relatedIssue: string | null;
  pullRequest: string;
  background: string;
  discussionNarratives: SummaryDiscussionNarrative[];
  whatChanged: SummaryWhatChangedEntry[];
  functionChangeInstances?: FunctionChangeInstance[];
  significanceFlags?: SummarySignificanceFlag[];
  changeContrast?: SummaryChangeContrastEntry[];
  changeSize?: SummaryChangeSize;
  metrics?: {
    discussionCount: number;
    commitCount: number;
    fileChangedCount: number;
    codeChangeCount: number;
    additions: number;
    deletions: number;
    hunkCount: number;
  };
  impact: {
    user: string[];
    system: string[];
    developer: string[];
  };
  testingVerification: string[];
  retrospectiveOutcomes?: Array<{
    outcome: string;
    evidenceRefs: string[];
  }>;
  notes: string[];
  markdown: string;
  markdownFile: string;
  generatedAt: string;
  model: string;
  sourceLastCommitAt?: string | null;
  sourceFingerprint?: string;
  reusedFromGeneratedAt?: string | null;
  retrievalContext?: SummaryRetrievalContext;
}

export interface SnapshotSummaryIndex {
  repo: string;
  generatedAt: string;
  model: string;
  templatePath: string;
  functionLineages?: FunctionLineageRecord[];
  issues: GeneratedIssueSummary[];
}

export interface SnapshotAstArtifact {
  repo: string;
  generatedAt: string;
  tree: HistoryTreeNode;
}

export interface SnapshotSummaryArtifacts {
  index: SnapshotSummaryIndex | null;
  ast: SnapshotAstArtifact | null;
}

export interface QuantitativeMetricValues {
  precision: number | null;
  recall: number | null;
  f1: number | null;
}

export interface QuantitativeTestingMetrics {
  dataset?: string | null;
  language: string;
  metricEngine: {
    name: "bert-score" | "token-overlap-fallback";
    semantic: boolean;
    fallback: boolean;
  };
  aggregate: {
    issueCount: number;
    similarityScoreMacro: QuantitativeMetricValues;
    bertScoreMacro?: QuantitativeMetricValues;
    tokenOverlapScoreMacro?: QuantitativeMetricValues;
  };
  issues: Array<Record<string, unknown>>;
  methodologicalNote: string;
  [key: string]: unknown;
}

export interface SnapshotQuantitativeTestingArtifact {
  evaluationSchemaVersion?: number;
  snapshotId: string;
  generatedAt: string | null;
  sourceSummaryGeneratedAt?: string | null;
  groundTruth: Record<string, unknown>;
  generatedComparison: Record<string, unknown>;
  metrics: QuantitativeTestingMetrics | null;
}

export type RagDocumentKind =
  | "issue"
  | "discussion"
  | "commit"
  | "patch"
  | "summary";

export interface RagDocumentInput {
  id: string;
  kind: RagDocumentKind;
  issueNumber: number | null;
  commitSha: string | null;
  filename: string | null;
  title: string;
  content: string;
  evidenceRefs: string[];
  metadata: Record<string, unknown>;
}

export interface RagRetrievedDocument extends RagDocumentInput {
  repo: string;
  snapshotId: string;
  score: number;
  excerpt: string;
}

export type RagRetrievalMethod =
  | "postgres-full-text"
  | "postgres-substring-fallback";

export type SummaryTemporalDirection =
  | "past"
  | "current"
  | "future"
  | "unknown";

export interface SummaryRetrievalContext {
  query: string;
  targetAt: string | null;
  retrievalMethod: RagRetrievalMethod | "unavailable";
  documents: Array<{
    documentId: string;
    kind: RagDocumentKind;
    issueNumber: number | null;
    commitSha: string | null;
    filename: string | null;
    title: string;
    sourceAt: string | null;
    temporalDirection: SummaryTemporalDirection;
    evidenceRefs: string[];
    score: number;
  }>;
}
