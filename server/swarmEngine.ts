import { randomUUID } from "node:crypto";
import { selectBlueprintsForSwarmSize, type SectionBlueprint } from "./blueprints.js";
import { LockManager } from "./locks.js";
import { probeOrcaRuntime } from "./orcaBridge.js";
import { PlaywrightPool } from "./playwrightPool.js";
import {
  extractComponentBlocks,
  extractStreamingHtmlPreview,
  generateWithProvider
} from "./providers.js";
import { SiteBuilder } from "./siteBuilder.js";
import type {
  AgentRole,
  AgentState,
  CursorTool,
  ExecutionSpan,
  LockSnapshot,
  ProviderId,
  Rect,
  RunMetrics,
  SectionArtifact,
  ServerMessage,
  SwarmEventRecord,
  SwarmSnapshot,
  SwarmTask,
  VerificationCheck
} from "./types.js";

const AGENT_NAMES = [
  "Ada",
  "Linus",
  "Grace",
  "Alan",
  "Margaret",
  "Ken",
  "Barbara",
  "Dennis",
  "Radia",
  "Guido",
  "Frances",
  "Bjarne",
  "Hedy",
  "Tim",
  "Katherine",
  "Edsger",
  "Joan",
  "Donald",
  "Sophie",
  "Niklaus",
  "Anita",
  "Brian",
  "Mary",
  "Rob"
];

// Vivid, accessible colors on light architectural paper (no purple-on-white)
const AGENT_COLORS = [
  "#0D99FF",
  "#E85D04",
  "#059669",
  "#DC2626",
  "#0891B2",
  "#D97706",
  "#BE185D",
  "#2563EB",
  "#15803D",
  "#C2410C",
  "#0F766E",
  "#B91C1C"
];

const DEFAULT_PROMPT =
  "MeshFlow: a real-time multi-agent orchestration platform where parallel AI workers build, verify, and ship production software concurrently.";

export class SwarmEngine {
  private readonly siteBuilder: SiteBuilder;
  private readonly playwrightPool: PlaywrightPool;
  private readonly locks: LockManager;
  private readonly sitePort: number;
  private readonly listeners = new Set<(msg: ServerMessage) => void>();

  private runId = "idle";
  private prompt = DEFAULT_PROMPT;
  private provider: ProviderId = "deepseek";
  private agentCount = 8;
  private runStatus: RunMetrics["status"] = "idle";
  private startedAt: number | null = null;
  private endedAt: number | null = null;
  private peakConcurrency = 0;
  private actionLatencies: number[] = [];
  private orcaConnected = false;
  private orcaRuntimeId: string | null = null;

  private blueprints = new Map<string, SectionBlueprint>();
  private agents = new Map<string, AgentState>();
  private tasks = new Map<string, SwarmTask>();
  private sections = new Map<string, SectionArtifact>();
  private spans: ExecutionSpan[] = [];
  private checks: VerificationCheck[] = [];
  private recentEvents: SwarmEventRecord[] = [];
  private sectionProgress = new Map<
    string,
    { lastError: string; lastPassed: number; stalledCount: number }
  >();

  private pauseResolvers = new Map<string, Array<() => void>>();
  private abortController: AbortController | null = null;
  private schedulerWakeups: Array<() => void> = [];
  private assembleQueue: Promise<void> = Promise.resolve();
  private workerLoopGeneration = 0;

  constructor(baseDir: string, sitePort: number) {
    this.sitePort = sitePort;
    this.siteBuilder = new SiteBuilder(baseDir);
    this.playwrightPool = new PlaywrightPool();
    this.locks = new LockManager((snap, ev) => {
      this.broadcast({ type: "locks_update", payload: snap });
      const sectionId = ev.resource.startsWith("section:")
        ? ev.resource.slice("section:".length)
        : undefined;
      if (sectionId) {
        const sec = this.sections.get(sectionId);
        if (sec) {
          sec.lockedBy = this.locks.ownerOf(ev.resource);
          this.broadcast({ type: "section_update", payload: { ...sec } });
        }
      }
      this.recordEvent({
        type: ev.type,
        agentId: ev.agentId,
        sectionId,
        summary:
          ev.type === "lock_acquired"
            ? `${this.agentName(ev.agentId)} acquired lock ${ev.resource}${ev.waitMs ? ` (waited ${ev.waitMs}ms)` : ""}`
            : ev.type === "lock_waiting"
              ? `${this.agentName(ev.agentId)} waiting on lock ${ev.resource}`
              : `${this.agentName(ev.agentId)} released lock ${ev.resource}`
      });
    });

    void probeOrcaRuntime().then((info) => {
      this.orcaConnected = info.connected;
      this.orcaRuntimeId = info.runtimeId;
      this.broadcastMetrics();
    });

    this.initIdleState();
  }

  subscribe(listener: (msg: ServerMessage) => void): () => void {
    this.listeners.add(listener);
    listener({ type: "snapshot", payload: this.getSnapshot() });
    return () => {
      this.listeners.delete(listener);
    };
  }

  getDistIndexPath(): string {
    return this.siteBuilder.getDistIndexPath();
  }

  getSnapshot(): SwarmSnapshot {
    return {
      metrics: this.computeMetrics(),
      agents: [...this.agents.values()],
      tasks: [...this.tasks.values()],
      sections: [...this.sections.values()].sort((a, b) => a.order - b.order),
      locks: this.locks.snapshot(),
      spans: this.spans,
      checks: this.checks,
      recentEvents: this.recentEvents.slice(-80)
    };
  }

  private initIdleState(): void {
    const bps = selectBlueprintsForSwarmSize(this.agentCount);
    this.blueprints.clear();
    this.sections.clear();
    for (const bp of bps) {
      this.blueprints.set(bp.sectionId, bp);
      this.sections.set(bp.sectionId, {
        sectionId: bp.sectionId,
        title: bp.title,
        order: bp.order,
        status: "empty",
        lockedBy: null,
        html: "",
        css: "",
        js: "",
        streamPreview: "",
        version: 0,
        updatedAt: Date.now(),
        lastError: null,
        filePath: `workspace/components/${bp.sectionId}.html`,
        expectedHeight: bp.expectedHeight,
        verifiedChecks: []
      });
    }
    this.agents.clear();
    const specs = this.buildAgentRoster(this.agentCount);
    for (const a of specs) {
      this.agents.set(a.id, a);
    }
  }

  private buildAgentRoster(count: number): AgentState[] {
    const total = Math.max(1, Math.floor(count));
    const qaCount = total === 1 ? 0 : Math.max(2, Math.floor(total * 0.35));
    const fixerCount = total >= 8 ? Math.max(1, Math.floor(total * 0.12)) : 0;
    const builderCount = Math.max(1, total - qaCount - fixerCount);

    const roles: AgentRole[] = [
      ...Array(builderCount).fill("builder"),
      ...Array(qaCount).fill("qa-browser"),
      ...Array(fixerCount).fill("fixer")
    ].slice(0, total);

    return roles.map((role, idx) => {
      const id = `agent-${idx + 1}`;
      const baseName = AGENT_NAMES[idx % AGENT_NAMES.length];
      const suffix = Math.floor(idx / AGENT_NAMES.length);
      const name = suffix === 0 ? baseName : `${baseName}-${suffix + 1}`;
      const angle = (idx / total) * Math.PI * 2;
      return {
        id,
        name,
        color: AGENT_COLORS[idx % AGENT_COLORS.length],
        role,
        status: "idle",
        paused: false,
        currentTaskId: null,
        currentSectionId: null,
        browserContextId: role === "qa-browser" ? `ctx-${id}` : null,
        lockHeld: null,
        progress: 0,
        cursor: {
          x: Math.round(600 + Math.cos(angle) * 260),
          y: Math.round(280 + Math.sin(angle) * 140),
          tool: role === "qa-browser" ? "verify" : role === "fixer" ? "fix" : "arrow",
          pressing: false,
          actionLabel: role === "qa-browser" ? "BrowserContext ready" : "Standby",
          targetSectionId: null,
          targetSelector: null,
          box: null,
          boxTone: "active",
          updatedAt: Date.now()
        },
        stats: {
          actionsCount: 0,
          tokensIn: 0,
          tokensOut: 0,
          costUsd: 0,
          failures: 0,
          recoveries: 0,
          avgLatencyMs: 0
        },
        logs: []
      };
    });
  }

  async startRun(options: {
    prompt?: string;
    provider?: ProviderId;
    agentCount?: number;
  }): Promise<SwarmSnapshot> {
    this.stopCurrentRun();

    this.workerLoopGeneration += 1;
    const gen = this.workerLoopGeneration;
    this.abortController = new AbortController();

    this.runId = `run-${randomUUID().slice(0, 8)}`;
    this.prompt = (options.prompt ?? DEFAULT_PROMPT).trim() || DEFAULT_PROMPT;
    this.provider = options.provider ?? "deepseek";
    this.agentCount = Math.max(1, Math.floor(options.agentCount ?? 8));
    this.runStatus = "running";
    this.startedAt = Date.now();
    this.endedAt = null;
    this.peakConcurrency = 0;
    this.actionLatencies = [];
    this.tasks.clear();
    this.spans = [];
    this.checks = [];
    this.recentEvents = [];
    this.sectionProgress.clear();
    this.locks.reset();

    await this.siteBuilder.init();

    const bps = selectBlueprintsForSwarmSize(this.agentCount);
    this.blueprints.clear();
    this.sections.clear();

    let cursorY = 16;
    for (const bp of bps) {
      this.blueprints.set(bp.sectionId, bp);
      this.sections.set(bp.sectionId, {
        sectionId: bp.sectionId,
        title: bp.title,
        order: bp.order,
        status: "empty",
        lockedBy: null,
        html: "",
        css: "",
        js: "",
        streamPreview: "",
        version: 0,
        updatedAt: Date.now(),
        lastError: null,
        filePath: `workspace/components/${bp.sectionId}.html`,
        expectedHeight: bp.expectedHeight,
        verifiedChecks: []
      });

      const buildTaskId = `build:${bp.sectionId}`;
      const verifyTaskId = `verify:${bp.sectionId}`;

      this.tasks.set(buildTaskId, {
        id: buildTaskId,
        title: `Build ${bp.title}`,
        sectionId: bp.sectionId,
        kind: "build",
        dependsOn: [],
        status: "ready",
        assignedAgentId: null,
        instruction: bp.designSpec,
        createdAt: Date.now(),
        startedAt: null,
        finishedAt: null,
        durationMs: null,
        retries: 0,
        error: null,
        checksPassed: 0,
        checksTotal: 1
      });

      this.tasks.set(verifyTaskId, {
        id: verifyTaskId,
        title: `Playwright verify ${bp.title}`,
        sectionId: bp.sectionId,
        kind: "verify",
        dependsOn: [buildTaskId],
        status: "pending",
        assignedAgentId: null,
        instruction: `Verify interactive DOM controls, layout geometry, and zero console errors for ${bp.sectionId}`,
        createdAt: Date.now(),
        startedAt: null,
        finishedAt: null,
        durationMs: null,
        retries: 0,
        error: null,
        checksPassed: 0,
        checksTotal: bp.verifySpec.length + 2
      });

      cursorY += bp.expectedHeight;
    }

    // Build initial placeholder site on disk
    await this.enqueueAssemble();

    // Initialize agent roster
    this.agents.clear();
    for (const agent of this.buildAgentRoster(this.agentCount)) {
      this.agents.set(agent.id, agent);
    }

    this.broadcast({ type: "snapshot", payload: this.getSnapshot() });

    // Launch all workers concurrently!
    for (const agent of this.agents.values()) {
      void this.runWorkerLoop(agent.id, gen);
    }

    // Pre-warm Playwright Chromium in parallel with LLM builds so verification starts with zero cold start!
    void this.playwrightPool.ensureBrowser().catch(() => {});

    return this.getSnapshot();
  }

  stopCurrentRun(): void {
    this.workerLoopGeneration += 1;
    this.abortController?.abort();
    this.abortController = null;
    for (const resolvers of this.pauseResolvers.values()) {
      for (const r of resolvers) r();
    }
    this.pauseResolvers.clear();
    this.wakeSchedulers();
  }

  pauseAgent(agentId: string): AgentState | null {
    const agent = this.agents.get(agentId);
    if (!agent) return null;
    agent.paused = true;
    agent.status = "paused";
    agent.cursor.actionLabel = "Paused by operator";
    this.addAgentLog(agent, "warn", "Agent paused by operator");
    this.recordEvent({
      type: "agent_paused",
      agentId,
      summary: `${agent.name} paused by operator`
    });
    this.broadcast({ type: "agent_update", payload: { ...agent } });
    return agent;
  }

  resumeAgent(agentId: string): AgentState | null {
    const agent = this.agents.get(agentId);
    if (!agent) return null;
    agent.paused = false;
    agent.status = agent.currentTaskId ? "running" : "idle";
    agent.cursor.actionLabel = agent.currentTaskId ? "Resumed execution" : "Ready";
    this.addAgentLog(agent, "info", "Agent resumed by operator");
    this.recordEvent({
      type: "agent_resumed",
      agentId,
      summary: `${agent.name} resumed`
    });
    const waiters = this.pauseResolvers.get(agentId);
    if (waiters) {
      for (const r of waiters) r();
      this.pauseResolvers.delete(agentId);
    }
    this.broadcast({ type: "agent_update", payload: { ...agent } });
    this.wakeSchedulers();
    return agent;
  }

  redirectAgent(agentId: string, instruction: string, sectionId?: string): SwarmTask | null {
    const agent = this.agents.get(agentId);
    if (!agent) return null;

    const targetSection =
      sectionId && this.sections.has(sectionId)
        ? sectionId
        : agent.currentSectionId && this.sections.has(agent.currentSectionId)
          ? agent.currentSectionId
          : [...this.sections.keys()][1] ?? [...this.sections.keys()][0];

    if (!targetSection) return null;

    const redirectTaskId = `redirect:${targetSection}:${Date.now().toString(36)}`;
    const task: SwarmTask = {
      id: redirectTaskId,
      title: `Redirect ${targetSection}: ${instruction.slice(0, 42)}`,
      sectionId: targetSection,
      kind: "redirect",
      dependsOn: [],
      status: "ready",
      assignedAgentId: agentId,
      instruction,
      createdAt: Date.now(),
      startedAt: null,
      finishedAt: null,
      durationMs: null,
      retries: 0,
      error: null,
      checksPassed: 0,
      checksTotal: 1
    };

    const verifyTaskId = `verify:${targetSection}:redir-${Date.now().toString(36)}`;
    const bp = this.blueprints.get(targetSection);
    const verifyTask: SwarmTask = {
      id: verifyTaskId,
      title: `Re-verify ${bp?.title ?? targetSection}`,
      sectionId: targetSection,
      kind: "verify",
      dependsOn: [redirectTaskId],
      status: "pending",
      assignedAgentId: null,
      instruction: `Re-verify ${targetSection} after operator redirect`,
      createdAt: Date.now(),
      startedAt: null,
      finishedAt: null,
      durationMs: null,
      retries: 0,
      error: null,
      checksPassed: 0,
      checksTotal: (bp?.verifySpec.length ?? 2) + 2
    };

    this.tasks.set(redirectTaskId, task);
    this.tasks.set(verifyTaskId, verifyTask);

    if (this.runStatus === "completed") {
      this.runStatus = "running";
      this.endedAt = null;
    }

    if (agent.paused) {
      this.resumeAgent(agentId);
    }

    this.addAgentLog(agent, "action", `Redirected on ${targetSection}`, instruction);
    this.recordEvent({
      type: "agent_redirected",
      agentId,
      sectionId: targetSection,
      taskId: redirectTaskId,
      summary: `${agent.name} redirected on ${targetSection}: "${instruction.slice(0, 60)}"`
    });
    this.broadcast({ type: "task_update", payload: { ...task } });
    this.broadcast({ type: "task_update", payload: { ...verifyTask } });
    this.broadcastMetrics();
    this.wakeSchedulers();
    return task;
  }

  async injectRealFault(sectionId = "pricing"): Promise<{
    sectionId: string;
    verifyTaskId: string;
  } | null> {
    const targetId = this.sections.has(sectionId)
      ? sectionId
      : [...this.sections.keys()].find((k) => this.sections.get(k)?.version) ?? null;
    if (!targetId) return null;

    const section = this.sections.get(targetId)!;
    // Inject a genuine broken JS handler & overflow bug directly into the real component on disk!
    section.js = `/* FAULT INJECTED: billing/interactive handler removed + forced runtime check failure */\nconsole.error("Swarm injected fault in ${targetId}: broken event listener");`;
    section.css = `${section.css}\n/* fault overflow */\n[data-swarm-section="${targetId}"] .swarm-fault-banner { width: 1560px; background: #FEE2E2; color: #991B1B; padding: 8px 16px; font-family: JetBrains Mono, monospace; font-size: 12px; }`;
    if (!section.html.includes("swarm-fault-banner")) {
      section.html = `<div class="swarm-fault-banner">INJECTED REAL FAULT: broken interactive handler + 1560px horizontal overflow</div>\n${section.html}`;
    }
    section.version += 1;
    section.status = "built";
    section.updatedAt = Date.now();

    await this.siteBuilder.writeComponent(section);
    await this.enqueueAssemble();

    const bp = this.blueprints.get(targetId);
    const verifyTaskId = `verify:${targetId}:fault-${Date.now().toString(36)}`;
    const verifyTask: SwarmTask = {
      id: verifyTaskId,
      title: `Audit fault in ${bp?.title ?? targetId}`,
      sectionId: targetId,
      kind: "verify",
      dependsOn: [],
      status: "ready",
      assignedAgentId: null,
      instruction: `Detect and report real failure in ${targetId}`,
      createdAt: Date.now(),
      startedAt: null,
      finishedAt: null,
      durationMs: null,
      retries: 0,
      error: null,
      checksPassed: 0,
      checksTotal: (bp?.verifySpec.length ?? 2) + 2
    };

    this.tasks.set(verifyTaskId, verifyTask);
    if (this.runStatus === "completed") {
      this.runStatus = "running";
      this.endedAt = null;
    }

    this.recordEvent({
      type: "fault_injected",
      sectionId: targetId,
      taskId: verifyTaskId,
      summary: `Injected real DOM overflow + broken JS handler into ${targetId} on disk; dispatching Playwright audit`
    });
    this.broadcast({ type: "section_update", payload: { ...section } });
    this.broadcast({ type: "task_update", payload: { ...verifyTask } });
    this.broadcastMetrics();
    this.wakeSchedulers();
    return { sectionId: targetId, verifyTaskId };
  }

  private async runWorkerLoop(agentId: string, gen: number): Promise<void> {
    while (gen === this.workerLoopGeneration) {
      const agent = this.agents.get(agentId);
      if (!agent) return;

      await this.waitIfPaused(agentId);
      if (gen !== this.workerLoopGeneration) return;

      const task = this.claimNextTask(agent);
      if (!task) {
        if (agent.status !== "paused") {
          const allDone = this.areAllTasksSettled();
          if (allDone && this.runStatus === "running") {
            this.finishRun();
          }
          if (agent.status !== "idle" && agent.status !== "done") {
            agent.status = allDone ? "done" : "idle";
            agent.currentTaskId = null;
            agent.currentSectionId = null;
            agent.cursor.actionLabel = allDone ? "Verified & idle" : "Awaiting ready task";
            agent.cursor.box = null;
            this.broadcast({ type: "agent_update", payload: { ...agent } });
          }
        }
        await this.waitForSchedulerWakeup(450);
        continue;
      }

      try {
        await this.executeTask(agent, task, gen);
      } catch (err) {
        if (gen !== this.workerLoopGeneration) return;
        const message = err instanceof Error ? err.message : String(err);
        task.status = "failed";
        task.error = message;
        task.finishedAt = Date.now();
        task.durationMs = task.startedAt ? task.finishedAt - task.startedAt : 0;
        agent.stats.failures += 1;
        agent.status = "error";
        this.addAgentLog(agent, "error", `Task ${task.id} crashed`, message);
        this.broadcast({ type: "task_update", payload: { ...task } });
        this.broadcast({ type: "agent_update", payload: { ...agent } });
      } finally {
        this.locks.releaseAllForAgent(agent.id);
        agent.lockHeld = null;
        agent.currentTaskId = null;
        this.unlockDependentTasks();
        this.broadcastMetrics();
        this.wakeSchedulers();
      }
    }
  }

  private claimNextTask(agent: AgentState): SwarmTask | null {
    const readyTasks = [...this.tasks.values()].filter((t) => t.status === "ready");
    if (readyTasks.length === 0) return null;

    // 1. Pinned redirect task for this specific agent has top priority
    const pinned = readyTasks.find((t) => t.assignedAgentId === agent.id);
    if (pinned) {
      pinned.status = "running";
      pinned.startedAt = Date.now();
      return pinned;
    }

    // 2. Role-aligned selection
    const candidates = readyTasks.filter((t) => {
      if (t.assignedAgentId && t.assignedAgentId !== agent.id) return false;
      if (agent.role === "qa-browser") {
        return t.kind === "verify";
      }
      if (agent.role === "fixer") {
        return t.kind === "fix" || t.kind === "build" || t.kind === "redirect";
      }
      // Builders take build, fix, redirect
      return t.kind === "build" || t.kind === "fix" || t.kind === "redirect";
    });

    if (candidates.length === 0) return null;

    // Prioritize fix > redirect > build > verify, preferring unlocked sections
    const rank = (k: SwarmTask["kind"]) =>
      k === "fix" ? 0 : k === "redirect" ? 1 : k === "build" ? 2 : 3;
    candidates.sort((a, b) => {
      const aLocked = this.locks.ownerOf(`section:${a.sectionId}`) ? 1 : 0;
      const bLocked = this.locks.ownerOf(`section:${b.sectionId}`) ? 1 : 0;
      if (aLocked !== bLocked) return aLocked - bLocked;
      return rank(a.kind) - rank(b.kind);
    });

    const chosen = candidates[0];
    chosen.status = "running";
    chosen.assignedAgentId = agent.id;
    chosen.startedAt = Date.now();
    return chosen;
  }

  private async executeTask(agent: AgentState, task: SwarmTask, gen: number): Promise<void> {
    const section = this.sections.get(task.sectionId);
    const bp = this.blueprints.get(task.sectionId);
    if (!section || !bp) return;

    const span: ExecutionSpan = {
      id: `span-${randomUUID().slice(0, 8)}`,
      agentId: agent.id,
      agentName: agent.name,
      color: agent.color,
      role: agent.role,
      taskId: task.id,
      sectionId: task.sectionId,
      kind: task.kind,
      startedAt: Date.now(),
      endedAt: null,
      status: "running"
    };
    this.spans.push(span);
    this.updatePeakConcurrency();

    agent.status = "running";
    agent.currentTaskId = task.id;
    agent.currentSectionId = task.sectionId;
    agent.progress = 8;

    this.addAgentLog(agent, "action", `Started ${task.kind} on ${task.sectionId}`, task.title);
    this.recordEvent({
      type: "task_started",
      agentId: agent.id,
      sectionId: task.sectionId,
      taskId: task.id,
      summary: `${agent.name} started ${task.kind} on ${bp.title}`
    });
    this.broadcast({ type: "task_update", payload: { ...task } });
    this.broadcast({ type: "span_update", payload: { ...span } });
    this.broadcast({ type: "agent_update", payload: { ...agent } });
    this.broadcastMetrics();

    if (task.kind === "verify") {
      await this.executeVerifyTask(agent, task, section, bp, span, gen);
    } else {
      await this.executeAuthorTask(agent, task, section, bp, span, gen);
    }
  }

  private estimateSectionRect(sectionId: string): Rect {
    const ordered = [...this.sections.values()].sort((a, b) => a.order - b.order);
    let y = 0;
    for (const s of ordered) {
      if (s.sectionId === sectionId) {
        return { x: 24, y, width: 1152, height: s.expectedHeight };
      }
      y += s.expectedHeight;
    }
    return { x: 24, y: 80, width: 1152, height: 340 };
  }

  private moveAgentCursor(
    agent: AgentState,
    opts: {
      x: number;
      y: number;
      tool: CursorTool;
      label: string;
      sectionId: string;
      selector?: string | null;
      box?: Rect | null;
      boxTone?: "active" | "verified" | "error" | "lock";
      pressing?: boolean;
    }
  ) {
    agent.cursor = {
      x: Math.round(opts.x),
      y: Math.round(opts.y),
      tool: opts.tool,
      pressing: Boolean(opts.pressing),
      actionLabel: opts.label,
      targetSectionId: opts.sectionId,
      targetSelector: opts.selector ?? null,
      box: opts.box ?? null,
      boxTone: opts.boxTone ?? "active",
      updatedAt: Date.now()
    };
    agent.stats.actionsCount += 1;
    this.broadcast({ type: "agent_update", payload: { ...agent } });
  }

  private async executeAuthorTask(
    agent: AgentState,
    task: SwarmTask,
    section: SectionArtifact,
    bp: SectionBlueprint,
    span: ExecutionSpan,
    gen: number
  ): Promise<void> {
    const resource = `section:${section.sectionId}`;
    const rect = this.estimateSectionRect(section.sectionId);

    // Move cursor to section & acquire lock
    agent.status = "waiting-lock";
    this.moveAgentCursor(agent, {
      x: rect.x + 80,
      y: rect.y + 42,
      tool: "crosshair",
      label: `Acquiring lock ${section.sectionId}`,
      sectionId: section.sectionId,
      box: rect,
      boxTone: "lock"
    });

    await this.locks.acquire(resource, agent.id);
    if (gen !== this.workerLoopGeneration) return;
    await this.waitIfPaused(agent.id);

    agent.status = "running";
    agent.lockHeld = resource;
    section.status = "building";
    section.lockedBy = agent.id;
    section.lastError = null;
    this.broadcast({ type: "section_update", payload: { ...section } });

    const isFix = task.kind === "fix";
    const isRedirect = task.kind === "redirect";

    this.moveAgentCursor(agent, {
      x: rect.x + rect.width * 0.28,
      y: rect.y + 56,
      tool: isFix ? "fix" : "crosshair",
      label: isFix
        ? `Diagnosing & patching ${section.sectionId}`
        : isRedirect
          ? `Applying redirect to ${section.sectionId}`
          : `Authoring ${bp.title}`,
      sectionId: section.sectionId,
      box: rect,
      boxTone: "active",
      pressing: true
    });

    const systemPrompt = `You are ${agent.name}, an autonomous frontend engineering agent inside a real-time multi-agent website swarm.
A shared Swiss architectural light-mode design system (.sw-band, .sw-surface, .sw-nav, .sw-hero-grid, .sw-h1, .sw-h2, .sw-lead, .sw-body, .sw-card, .sw-btn, .sw-btn-dark, .sw-stat-grid, .sw-code-win, .sw-pricing-grid, .sw-faq-list, .sw-footer-bar) is ALREADY loaded globally.
STRICT RULES:
1. USE the shared .sw-* classes specified in the component spec so every section shares identical spacing, typography, hairline borders, and Swiss editorial craft. Keep your \`\`\`css block tiny (0-20 lines of subtle section-scoped polish only — do NOT override global layout widths or colors).
2. Light mode ONLY (#F8F9FA paper, #FFFFFF cards, #121417 ink, #0D99FF blue accent). NEVER dark mode. NEVER purple-on-white. NEVER emojis.
3. Output EXACTLY three fenced code blocks in order: \`\`\`html ... \`\`\`, \`\`\`css ... \`\`\`, and \`\`\`js ... \`\`\`.
4. Do NOT put data-swarm-section on your HTML root (the outer <section data-swarm-section="${section.sectionId}"> wrapper already provides it).
5. Scope ALL JS DOM queries inside the pre-defined variable \`root\` (document.querySelector('[data-swarm-section="${section.sectionId}"]')). Wire ALL interactive listeners cleanly with zero errors and include EVERY required data-testid.`;

    let userPrompt = `Website mission: ${this.prompt}

Your assigned component: ${bp.title} (sectionId: "${bp.sectionId}")
Required data-testid attributes (ALL mandatory): ${bp.requiredTestIds.join(", ")}

Specification:
${bp.designSpec}

Return clean, production-grade \`\`\`html, \`\`\`css, and \`\`\`js blocks now.`;

    if (isFix) {
      userPrompt = `REAL PLAYWRIGHT QA FAILURE DETECTED in section "${section.sectionId}".
Failure report from independent Chromium BrowserContext:
${task.instruction}

Existing HTML:
\`\`\`html
${section.html}
\`\`\`
Existing CSS:
\`\`\`css
${section.css}
\`\`\`
Existing JS:
\`\`\`js
${section.js}
\`\`\`

Fix ALL reported issues completely! Remove any fault banners or horizontal overflow (>1200px), ensure zero console errors, ensure ALL required data-testids (${bp.requiredTestIds.join(", ")}) exist and work interactively. Output complete repaired \`\`\`html, \`\`\`css, and \`\`\`js blocks.`;
    } else if (isRedirect) {
      userPrompt = `OPERATOR LIVE REDIRECT for section "${section.sectionId}":
"${task.instruction}"

Website mission: ${this.prompt}
Keep all required data-testids working (${bp.requiredTestIds.join(", ")}) and keep light-mode architectural styling clean.
Existing HTML:
\`\`\`html
${section.html}
\`\`\`
Output complete updated \`\`\`html, \`\`\`css, and \`\`\`js blocks.`;
    }

    let lastStreamBroadcast = 0;
    let chunkCount = 0;
    const tCallStart = Date.now();

    const llmResult = await generateWithProvider({
      provider: this.provider,
      systemPrompt,
      userPrompt,
      signal: this.abortController?.signal,
      onToken: (_delta, fullText) => {
        chunkCount += 1;
        const now = Date.now();
        if (now - lastStreamBroadcast < 110) return;
        lastStreamBroadcast = now;

        const previewHtml = extractStreamingHtmlPreview(fullText);
        if (previewHtml) {
          section.streamPreview = previewHtml;
          this.broadcast({ type: "section_update", payload: { ...section } });
        }

        // Move cursor organically along the real streaming progress inside this section's frame
        const progressRatio = Math.min(0.92, fullText.length / 2600);
        agent.progress = Math.round(12 + progressRatio * 75);
        const col = (chunkCount % 5) / 4;
        const row = Math.min(0.82, 0.16 + progressRatio * 0.68);
        this.moveAgentCursor(agent, {
          x: rect.x + 48 + col * (rect.width - 140),
          y: rect.y + 34 + row * Math.max(80, rect.height - 64),
          tool: isFix ? "fix" : "text",
          label: `${isFix ? "Patching" : "Typing"} ${section.sectionId} (${fullText.length} chars)`,
          sectionId: section.sectionId,
          box: rect,
          boxTone: "active"
        });
      }
    });

    if (gen !== this.workerLoopGeneration) return;
    await this.waitIfPaused(agent.id);

    this.actionLatencies.push(llmResult.latencyMs);
    agent.stats.tokensIn += llmResult.tokensIn;
    agent.stats.tokensOut += llmResult.tokensOut;
    agent.stats.costUsd += llmResult.costUsd;
    agent.stats.avgLatencyMs = Math.round(
      (agent.stats.avgLatencyMs * Math.max(0, agent.stats.actionsCount - 1) +
        llmResult.latencyMs) /
        Math.max(1, agent.stats.actionsCount)
    );

    const parsed = extractComponentBlocks(llmResult.text);
    if (!parsed.html || parsed.html.length < 30) {
      throw new Error(`LLM returned empty HTML for ${section.sectionId}`);
    }

    section.html = parsed.html;
    section.css = parsed.css;
    section.js = parsed.js;
    section.streamPreview = "";
    section.version += 1;
    section.status = "built";
    section.updatedAt = Date.now();
    section.lastError = null;

    // Deterministic write to disk + bundle dist/index.html
    const writtenPath = await this.siteBuilder.writeComponent(section);
    await this.enqueueAssemble();

    task.status = "passed";
    task.finishedAt = Date.now();
    task.durationMs = task.startedAt ? task.finishedAt - task.startedAt : llmResult.latencyMs;
    task.checksPassed = 1;
    span.endedAt = Date.now();
    span.status = "passed";

    if (isFix) {
      agent.stats.recoveries += 1;
    }

    agent.progress = 100;
    this.moveAgentCursor(agent, {
      x: rect.x + rect.width - 96,
      y: rect.y + Math.min(72, rect.height * 0.4),
      tool: "arrow",
      label: `Wrote ${section.sectionId} v${section.version} (${llmResult.latencyMs}ms)`,
      sectionId: section.sectionId,
      box: rect,
      boxTone: "verified"
    });

    this.addAgentLog(
      agent,
      "pass",
      `Wrote ${writtenPath} (v${section.version})`,
      `${llmResult.model} | ${llmResult.tokensIn} in / ${llmResult.tokensOut} out | $${llmResult.costUsd.toFixed(5)} | ${Date.now() - tCallStart}ms`
    );

    this.recordEvent({
      type: "section_written",
      agentId: agent.id,
      sectionId: section.sectionId,
      taskId: task.id,
      summary: `${agent.name} wrote ${section.sectionId} v${section.version} (${parsed.html.length + parsed.css.length + parsed.js.length} bytes, ${llmResult.latencyMs}ms)`,
      passed: true
    });

    this.broadcast({ type: "section_update", payload: { ...section } });
    this.broadcast({ type: "task_update", payload: { ...task } });
    this.broadcast({ type: "span_update", payload: { ...span } });
    this.locks.release(resource, agent.id);
    agent.lockHeld = null;
  }

  private async executeVerifyTask(
    agent: AgentState,
    task: SwarmTask,
    section: SectionArtifact,
    bp: SectionBlueprint,
    span: ExecutionSpan,
    gen: number
  ): Promise<void> {
    section.status = "verifying";
    this.broadcast({ type: "section_update", payload: { ...section } });

    const siteUrl = `http://127.0.0.1:${this.sitePort}/site`;
    const verifiedChecks: VerificationCheck[] = [];

    const result = await this.playwrightPool.verifySection({
      agentId: agent.id,
      siteUrl,
      blueprint: bp,
      screenshotsDir: this.siteBuilder.screenshotsDir,
      waitIfPaused: () => this.waitIfPaused(agent.id),
      onAction: (ev) => {
        if (gen !== this.workerLoopGeneration) return;
        const cx = ev.rect.x + ev.rect.width * 0.5;
        const cy = ev.rect.y + ev.rect.height * 0.5;
        this.moveAgentCursor(agent, {
          x: cx,
          y: cy,
          tool: ev.action === "click" ? "click" : ev.action === "type" ? "text" : "verify",
          label: ev.label,
          sectionId: ev.sectionId,
          selector: ev.selector,
          box: ev.rect,
          boxTone:
            ev.passed === false
              ? "error"
              : ev.passed === true
                ? "verified"
                : "active",
          pressing: ev.action === "click"
        });

        if (ev.action === "click" || ev.passed !== undefined) {
          this.broadcast({
            type: "ripple",
            payload: {
              id: `rip-${randomUUID().slice(0, 6)}`,
              agentId: agent.id,
              color:
                ev.passed === false
                  ? "#E5484D"
                  : ev.passed === true
                    ? "#059669"
                    : agent.color,
              x: Math.round(cx),
              y: Math.round(cy),
              tone:
                ev.passed === false
                  ? "error"
                  : ev.passed === true
                    ? "pass"
                    : "click",
              ts: Date.now()
            }
          });
        }
      },
      onCheck: (check) => {
        if (gen !== this.workerLoopGeneration) return;
        verifiedChecks.push(check);
        this.checks.push(check);
        this.actionLatencies.push(check.latencyMs);
        this.broadcast({ type: "check_update", payload: check });
        this.addAgentLog(
          agent,
          check.passed ? "pass" : "error",
          `${check.passed ? "PASS" : "FAIL"} [${check.action}] ${check.name}`,
          `${check.detail} (${check.latencyMs}ms)`
        );
        this.recordEvent({
          type: "browser_action",
          agentId: agent.id,
          sectionId: check.sectionId,
          taskId: task.id,
          summary: `${agent.name} [${agent.browserContextId}] ${check.passed ? "PASS" : "FAIL"}: ${check.name}`,
          rect: check.rect,
          passed: check.passed
        });
      }
    });

    if (gen !== this.workerLoopGeneration) return;

    section.verifiedChecks = verifiedChecks;
    task.checksPassed = verifiedChecks.filter((c) => c.passed).length;
    task.checksTotal = verifiedChecks.length;
    task.finishedAt = Date.now();
    task.durationMs = task.startedAt ? task.finishedAt - task.startedAt : 0;
    span.endedAt = Date.now();

    if (result.passed) {
      section.status = "verified";
      section.lastError = null;
      task.status = "passed";
      span.status = "passed";
      agent.progress = 100;

      this.sectionProgress.delete(section.sectionId);
      this.recordEvent({
        type: "task_passed",
        agentId: agent.id,
        sectionId: section.sectionId,
        taskId: task.id,
        summary: `${agent.name} verified ${bp.title}: ${task.checksPassed}/${task.checksTotal} Playwright checks passed`,
        passed: true
      });
    } else {
      const errorSummary = result.failures.join(" | ");
      section.status = "failed";
      section.lastError = errorSummary;
      task.status = "failed";
      task.error = errorSummary;
      span.status = "failed";
      agent.stats.failures += 1;

      this.recordEvent({
        type: "task_failed",
        agentId: agent.id,
        sectionId: section.sectionId,
        taskId: task.id,
        summary: `${agent.name} caught failure in ${bp.title}: ${errorSummary.slice(0, 120)}`,
        passed: false
      });

      // Progress-aware recovery: keep fixing with no arbitrary retry cap while progress is being made.
      // Only halt if genuinely stuck (identical error repeated consecutively with zero improvement in passed checks).
      const prev = this.sectionProgress.get(section.sectionId);
      const isStalled =
        prev !== undefined &&
        prev.lastError === errorSummary &&
        task.checksPassed <= prev.lastPassed;
      const stalledCount = isStalled ? prev.stalledCount + 1 : 0;
      this.sectionProgress.set(section.sectionId, {
        lastError: errorSummary,
        lastPassed: task.checksPassed,
        stalledCount
      });

      const attemptNum = task.retries + 1;
      if (stalledCount < 2) {
        const fixId = `fix:${section.sectionId}:try${attemptNum}-${Date.now().toString(36)}`;
        const reverifyId = `verify:${section.sectionId}:re${attemptNum}-${Date.now().toString(36)}`;

        const fixTask: SwarmTask = {
          id: fixId,
          title: `Auto-fix ${bp.title} (attempt ${attemptNum})`,
          sectionId: section.sectionId,
          kind: "fix",
          dependsOn: [],
          status: "ready",
          assignedAgentId: null,
          instruction: errorSummary,
          createdAt: Date.now(),
          startedAt: null,
          finishedAt: null,
          durationMs: null,
          retries: attemptNum,
          error: null,
          checksPassed: 0,
          checksTotal: 1
        };

        const reverifyTask: SwarmTask = {
          id: reverifyId,
          title: `Re-verify ${bp.title} after fix`,
          sectionId: section.sectionId,
          kind: "verify",
          dependsOn: [fixId],
          status: "pending",
          assignedAgentId: null,
          instruction: `Re-run deterministic Playwright checks on ${section.sectionId}`,
          createdAt: Date.now(),
          startedAt: null,
          finishedAt: null,
          durationMs: null,
          retries: attemptNum,
          error: null,
          checksPassed: 0,
          checksTotal: bp.verifySpec.length + 2
        };

        this.tasks.set(fixId, fixTask);
        this.tasks.set(reverifyId, reverifyTask);
        this.broadcast({ type: "task_update", payload: { ...fixTask } });
        this.broadcast({ type: "task_update", payload: { ...reverifyTask } });
      }
    }

    this.broadcast({ type: "section_update", payload: { ...section } });
    this.broadcast({ type: "task_update", payload: { ...task } });
    this.broadcast({ type: "span_update", payload: { ...span } });
    this.broadcast({ type: "agent_update", payload: { ...agent } });
  }

  private unlockDependentTasks(): void {
    for (const task of this.tasks.values()) {
      if (task.status !== "pending") continue;
      const depsPassed = task.dependsOn.every(
        (depId) => this.tasks.get(depId)?.status === "passed"
      );
      if (depsPassed) {
        task.status = "ready";
        this.broadcast({ type: "task_update", payload: { ...task } });
      }
    }
  }

  private areAllTasksSettled(): boolean {
    if (this.tasks.size === 0) return false;
    for (const t of this.tasks.values()) {
      if (t.status === "pending" || t.status === "ready" || t.status === "running") {
        return false;
      }
    }
    return true;
  }

  private finishRun(): void {
    const allSectionsVerified = [...this.sections.values()].every(
      (s) => s.status === "verified"
    );
    this.runStatus = allSectionsVerified ? "completed" : "failed";
    this.endedAt = Date.now();
    this.broadcastMetrics();
  }

  private enqueueAssemble(): Promise<void> {
    this.assembleQueue = this.assembleQueue.then(async () => {
      await this.siteBuilder.assembleSite([...this.sections.values()], this.prompt);
    });
    return this.assembleQueue;
  }

  private async waitIfPaused(agentId: string): Promise<void> {
    const agent = this.agents.get(agentId);
    if (!agent || !agent.paused) return;
    await new Promise<void>((resolve) => {
      const list = this.pauseResolvers.get(agentId) ?? [];
      list.push(resolve);
      this.pauseResolvers.set(agentId, list);
    });
  }

  private waitForSchedulerWakeup(ms: number): Promise<void> {
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        this.schedulerWakeups = this.schedulerWakeups.filter((fn) => fn !== wake);
        resolve();
      }, ms);
      const wake = () => {
        clearTimeout(timer);
        resolve();
      };
      this.schedulerWakeups.push(wake);
    });
  }

  private wakeSchedulers(): void {
    const list = this.schedulerWakeups.splice(0, this.schedulerWakeups.length);
    for (const fn of list) fn();
  }

  private updatePeakConcurrency(): void {
    const active = this.spans.filter((s) => s.endedAt === null).length;
    if (active > this.peakConcurrency) {
      this.peakConcurrency = active;
    }
  }

  private computeOverlappingSpanPairs(): number {
    let pairs = 0;
    const now = Date.now();
    for (let i = 0; i < this.spans.length; i++) {
      const a = this.spans[i];
      const aEnd = a.endedAt ?? now;
      for (let j = i + 1; j < this.spans.length; j++) {
        const b = this.spans[j];
        if (a.agentId === b.agentId) continue;
        const bEnd = b.endedAt ?? now;
        if (a.startedAt < bEnd && b.startedAt < aEnd) {
          pairs += 1;
        }
      }
    }
    return pairs;
  }

  private computeMetrics(): RunMetrics {
    const now = Date.now();
    const elapsedMs = this.startedAt ? (this.endedAt ?? now) - this.startedAt : 0;
    const agents = [...this.agents.values()];
    const currentConcurrency = this.spans.filter((s) => s.endedAt === null).length;
    const totalActions = agents.reduce((acc, a) => acc + a.stats.actionsCount, 0);
    const totalCostUsd = agents.reduce((acc, a) => acc + a.stats.costUsd, 0);
    const totalTokensIn = agents.reduce((acc, a) => acc + a.stats.tokensIn, 0);
    const totalTokensOut = agents.reduce((acc, a) => acc + a.stats.tokensOut, 0);
    const failureCount = agents.reduce((acc, a) => acc + a.stats.failures, 0);
    const recoveryCount = agents.reduce((acc, a) => acc + a.stats.recoveries, 0);

    // Count latest verified checks across all sections
    const latestChecks = [...this.sections.values()].flatMap((s) => s.verifiedChecks);
    const checksPassed = latestChecks.filter((c) => c.passed).length;
    const checksTotal = latestChecks.length;

    const sortedLat = [...this.actionLatencies].sort((a, b) => a - b);
    const medianActionLatencyMs =
      sortedLat.length > 0 ? sortedLat[Math.floor(sortedLat.length / 2)] : 0;

    return {
      runId: this.runId,
      prompt: this.prompt,
      provider: this.provider,
      agentCount: this.agentCount,
      status: this.runStatus,
      startedAt: this.startedAt,
      endedAt: this.endedAt,
      elapsedMs,
      currentConcurrency,
      peakConcurrency: this.peakConcurrency,
      overlappingSpanPairs: this.computeOverlappingSpanPairs(),
      totalActions,
      actionsPerSec:
        elapsedMs > 200 ? Number(((totalActions / elapsedMs) * 1000).toFixed(2)) : 0,
      medianActionLatencyMs,
      totalCostUsd: Number(totalCostUsd.toFixed(6)),
      totalTokensIn,
      totalTokensOut,
      failureCount,
      recoveryCount,
      checksPassed,
      checksTotal,
      orcaConnected: this.orcaConnected,
      orcaRuntimeId: this.orcaRuntimeId,
      builtSiteUrl: `http://127.0.0.1:${this.sitePort}/site`
    };
  }

  private addAgentLog(
    agent: AgentState,
    level: "info" | "action" | "warn" | "error" | "pass",
    message: string,
    detail?: string
  ) {
    agent.logs.push({
      id: `log-${randomUUID().slice(0, 6)}`,
      ts: Date.now(),
      level,
      message,
      detail
    });
    if (agent.logs.length > 60) {
      agent.logs.splice(0, agent.logs.length - 60);
    }
  }

  private recordEvent(
    ev: Omit<SwarmEventRecord, "id" | "ts">
  ): void {
    const full: SwarmEventRecord = {
      id: `ev-${randomUUID().slice(0, 8)}`,
      ts: Date.now(),
      ...ev
    };
    this.recentEvents.push(full);
    if (this.recentEvents.length > 250) {
      this.recentEvents.splice(0, this.recentEvents.length - 250);
    }
    this.broadcast({ type: "event", payload: full });
  }

  private agentName(agentId: string): string {
    return this.agents.get(agentId)?.name ?? agentId;
  }

  private broadcast(msg: ServerMessage): void {
    for (const listener of this.listeners) {
      try {
        listener(msg);
      } catch {
        // Ignore broken listener
      }
    }
  }

  private broadcastMetrics(): void {
    this.broadcast({ type: "metrics_update", payload: this.computeMetrics() });
  }

  async shutdown(): Promise<void> {
    this.stopCurrentRun();
    await this.playwrightPool.closeAll();
  }
}
