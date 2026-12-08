export type ProviderId = "deepseek" | "claude" | "codex";

export type AgentRole = "builder" | "qa-browser" | "fixer";

export type AgentStatus =
  | "idle"
  | "waiting-lock"
  | "running"
  | "paused"
  | "error"
  | "done";

export type CursorTool = "arrow" | "crosshair" | "text" | "click" | "verify" | "fix";

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface AgentCursorState {
  x: number;
  y: number;
  tool: CursorTool;
  pressing: boolean;
  actionLabel: string;
  targetSectionId: string | null;
  targetSelector: string | null;
  box: Rect | null;
  boxTone: "active" | "verified" | "error" | "lock";
  updatedAt: number;
}

export interface AgentLogEntry {
  id: string;
  ts: number;
  level: "info" | "action" | "warn" | "error" | "pass";
  message: string;
  detail?: string;
}

export interface AgentState {
  id: string;
  name: string;
  color: string;
  role: AgentRole;
  status: AgentStatus;
  paused: boolean;
  currentTaskId: string | null;
  currentSectionId: string | null;
  browserContextId: string | null;
  lockHeld: string | null;
  progress: number;
  cursor: AgentCursorState;
  stats: {
    actionsCount: number;
    tokensIn: number;
    tokensOut: number;
    costUsd: number;
    failures: number;
    recoveries: number;
    avgLatencyMs: number;
  };
  logs: AgentLogEntry[];
}

export type TaskKind = "build" | "verify" | "fix" | "redirect";
export type TaskStatus = "pending" | "ready" | "running" | "failed" | "passed";

export interface SwarmTask {
  id: string;
  title: string;
  sectionId: string;
  kind: TaskKind;
  dependsOn: string[];
  status: TaskStatus;
  assignedAgentId: string | null;
  instruction: string;
  createdAt: number;
  startedAt: number | null;
  finishedAt: number | null;
  durationMs: number | null;
  retries: number;
  error: string | null;
  checksPassed: number;
  checksTotal: number;
}

export type SectionStatus =
  | "empty"
  | "building"
  | "built"
  | "verifying"
  | "verified"
  | "failed";

export interface SectionArtifact {
  sectionId: string;
  title: string;
  order: number;
  status: SectionStatus;
  lockedBy: string | null;
  html: string;
  css: string;
  js: string;
  streamPreview: string;
  version: number;
  updatedAt: number;
  lastError: string | null;
  filePath: string;
  expectedHeight: number;
  verifiedChecks: VerificationCheck[];
}

export interface VerificationCheck {
  id: string;
  sectionId: string;
  name: string;
  selector?: string;
  action: "click" | "type" | "assert" | "layout" | "console";
  passed: boolean;
  detail: string;
  rect?: Rect;
  latencyMs: number;
  ts: number;
  agentId: string;
}

export interface ExecutionSpan {
  id: string;
  agentId: string;
  agentName: string;
  color: string;
  role: AgentRole;
  taskId: string;
  sectionId: string;
  kind: TaskKind;
  startedAt: number;
  endedAt: number | null;
  status: "running" | "passed" | "failed";
}

export interface LockSnapshot {
  resource: string;
  ownerAgentId: string;
  acquiredAt: number;
  waiters: string[];
}

export interface RunMetrics {
  runId: string;
  prompt: string;
  provider: ProviderId;
  agentCount: number;
  status: "idle" | "running" | "completed" | "failed";
  startedAt: number | null;
  endedAt: number | null;
  elapsedMs: number;
  currentConcurrency: number;
  peakConcurrency: number;
  overlappingSpanPairs: number;
  totalActions: number;
  actionsPerSec: number;
  medianActionLatencyMs: number;
  totalCostUsd: number;
  totalTokensIn: number;
  totalTokensOut: number;
  failureCount: number;
  recoveryCount: number;
  checksPassed: number;
  checksTotal: number;
  orcaConnected: boolean;
  orcaRuntimeId: string | null;
  builtSiteUrl: string;
}

export interface SwarmSnapshot {
  metrics: RunMetrics;
  agents: AgentState[];
  tasks: SwarmTask[];
  sections: SectionArtifact[];
  locks: LockSnapshot[];
  spans: ExecutionSpan[];
  checks: VerificationCheck[];
  recentEvents: SwarmEventRecord[];
}

export interface SwarmEventRecord {
  id: string;
  ts: number;
  type:
    | "lock_acquired"
    | "lock_waiting"
    | "lock_released"
    | "section_stream"
    | "section_written"
    | "browser_action"
    | "task_started"
    | "task_passed"
    | "task_failed"
    | "fault_injected"
    | "agent_paused"
    | "agent_resumed"
    | "agent_redirected";
  agentId?: string;
  sectionId?: string;
  taskId?: string;
  summary: string;
  rect?: Rect;
  passed?: boolean;
}

export type ServerMessage =
  | { type: "snapshot"; payload: SwarmSnapshot }
  | { type: "agent_update"; payload: AgentState }
  | { type: "section_update"; payload: SectionArtifact }
  | { type: "task_update"; payload: SwarmTask }
  | { type: "locks_update"; payload: LockSnapshot[] }
  | { type: "span_update"; payload: ExecutionSpan }
  | { type: "check_update"; payload: VerificationCheck }
  | { type: "metrics_update"; payload: RunMetrics }
  | {
      type: "ripple";
      payload: {
        id: string;
        agentId: string;
        color: string;
        x: number;
        y: number;
        tone: "click" | "pass" | "error";
        ts: number;
      };
    }
  | { type: "event"; payload: SwarmEventRecord };
