export type DevMissionPhase =
  | 'exploring'
  | 'planning'
  | 'isolating'
  | 'editing'
  | 'verifying'
  | 'awaiting_approval'
  | 'approved'
  | 'discarded'
  | 'failed';

export type DevMissionKind = 'html_pilot' | 'repo_mission';

export interface DevSearchMatch {
  file: string;
  line: number;
  preview: string;
}

export interface DevFileSlice {
  file: string;
  startLine: number;
  endLine: number;
  totalLines: number;
  content: string;
}

export interface DevRepoExplorationSummary {
  workspaceRoot: string;
  listedFiles: string[];
  searchQueries: string[];
  searchMatches: DevSearchMatch[];
  readSnippets: DevFileSlice[];
}

export interface DevChangedFile {
  path: string;
  status: 'added' | 'modified' | 'deleted';
  additions: number;
  deletions: number;
  diff: string;
  sizeBytes: number;
}

export interface DevVerificationCheck {
  name: string;
  command: string;
  passed: boolean;
  exitCode: number;
  durationMs: number;
  output: string;
  consoleErrors?: string[];
  pageErrors?: string[];
  pageTitle?: string;
  renderedTextLength?: number;
}

export interface DevMissionRecord {
  missionId: string;
  kind: DevMissionKind;
  objective: string;
  phase: DevMissionPhase;
  sessionId?: string;
  modelUsed: string;
  providerUsed: string;
  workspaceRoot: string;
  worktreePath: string;
  branchName: string;
  exploration: DevRepoExplorationSummary;
  planSteps: string[];
  changedFiles: DevChangedFile[];
  unifiedDiff: string;
  verifications: DevVerificationCheck[];
  allVerificationsPassed: boolean;
  previewEntryFile?: string;
  hasHtmlPreview: boolean;
  screenshotPath?: string;
  hasScreenshot: boolean;
  repairAttempts: number;
  integratedFiles: string[];
  mainWorkspaceUntouched: boolean;
  error?: string;
  durationMs: number;
  createdAt: string;
  updatedAt: string;
}

export interface DevMissionChatSummary {
  missionId: string;
  kind: DevMissionKind;
  objective: string;
  phase: DevMissionPhase;
  modelUsed: string;
  branchName: string;
  planSteps: string[];
  changedFiles: Array<{
    path: string;
    status: 'added' | 'modified' | 'deleted';
    additions: number;
    deletions: number;
  }>;
  unifiedDiff: string;
  verifications: DevVerificationCheck[];
  allVerificationsPassed: boolean;
  previewEntryFile?: string;
  hasHtmlPreview: boolean;
  hasScreenshot: boolean;
  mainWorkspaceUntouched: boolean;
  integratedFiles: string[];
  error?: string;
  durationMs: number;
}

export interface DevMissionRequest {
  objective: string;
  sessionId?: string;
  kind?: DevMissionKind;
  targetFiles?: string[];
  model?: string;
  maxRepairs?: number;
  runTypecheck?: boolean;
  testFiles?: string[];
}
