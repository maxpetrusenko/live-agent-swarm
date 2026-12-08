export type {
  AgentCursorState,
  AgentLogEntry,
  AgentRole,
  AgentState,
  AgentStatus,
  CursorTool,
  ExecutionSpan,
  LockSnapshot,
  ProviderId,
  Rect,
  RunMetrics,
  SectionArtifact,
  SectionStatus,
  ServerMessage,
  SwarmEventRecord,
  SwarmSnapshot,
  SwarmTask,
  TaskKind,
  TaskStatus,
  VerificationCheck
} from "../server/types";

export interface RippleEffect {
  id: string;
  agentId: string;
  color: string;
  x: number;
  y: number;
  tone: "click" | "pass" | "error";
  ts: number;
}

export interface RenderedCursor {
  agentId: string;
  x: number;
  y: number;
  press: number;
}
