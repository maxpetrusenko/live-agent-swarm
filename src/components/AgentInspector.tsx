import { useState } from "react";
import { Pause, Play, Send, X } from "lucide-react";
import type { AgentState, SectionArtifact, SwarmTask } from "../types";

interface AgentInspectorProps {
  agent: AgentState;
  tasks: SwarmTask[];
  sections: SectionArtifact[];
  onClose: () => void;
  onPause: (agentId: string) => void;
  onResume: (agentId: string) => void;
  onRedirect: (agentId: string, instruction: string, sectionId?: string) => Promise<boolean>;
}

export function AgentInspector({
  agent,
  tasks,
  sections,
  onClose,
  onPause,
  onResume,
  onRedirect
}: AgentInspectorProps) {
  const [instruction, setInstruction] = useState("");
  const [targetSection, setTargetSection] = useState<string>(
    agent.currentSectionId ?? sections[1]?.sectionId ?? sections[0]?.sectionId ?? "hero"
  );
  const [sending, setSending] = useState(false);

  const currentTask = tasks.find((t) => t.id === agent.currentTaskId) ?? null;

  const handleRedirectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!instruction.trim()) return;
    setSending(true);
    try {
      await onRedirect(agent.id, instruction.trim(), targetSection);
      setInstruction("");
    } finally {
      setSending(false);
    }
  };

  return (
    <aside className="inspector-drawer" aria-label="Agent inspector">
      <div className="inspector-header">
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span
            className="agent-dot"
            style={{ width: 12, height: 12, background: agent.color }}
          />
          <div>
            <div style={{ fontWeight: 700, fontSize: 15, lineHeight: 1.2 }}>
              {agent.name}
            </div>
            <div className="mono" style={{ fontSize: 11, color: "#556070" }}>
              {agent.role} | {agent.status}
              {agent.browserContextId ? ` | ${agent.browserContextId}` : ""}
            </div>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          {agent.paused ? (
            <button
              className="btn btn-accent"
              style={{ height: 30, padding: "0 10px" }}
              onClick={() => onResume(agent.id)}
            >
              <Play size={12} />
              Resume
            </button>
          ) : (
            <button
              className="btn"
              style={{ height: 30, padding: "0 10px" }}
              onClick={() => onPause(agent.id)}
            >
              <Pause size={12} />
              Pause
            </button>
          )}
          <button
            className="btn"
            style={{ height: 30, width: 30, padding: 0, justifyContent: "center" }}
            onClick={onClose}
            aria-label="Close inspector"
          >
            <X size={14} />
          </button>
        </div>
      </div>

      <div className="inspector-body">
        <div>
          <div className="stat-label">Current Task & Lock</div>
          <div
            style={{
              padding: "9px 11px",
              borderRadius: 8,
              border: "1px solid #DFE3EA",
              background: "#F6F7F9",
              fontSize: 12.5
            }}
          >
            <div style={{ fontWeight: 600 }}>
              {currentTask ? currentTask.title : agent.cursor.actionLabel}
            </div>
            <div className="mono" style={{ fontSize: 11, color: "#556070", marginTop: 4 }}>
              Section: {agent.currentSectionId ?? "none"} | Lock: {agent.lockHeld ?? "none"} | Pos: ({agent.cursor.x}, {agent.cursor.y})
            </div>
          </div>
        </div>

        <div className="stat-grid">
          <div className="stat-cell">
            <div className="stat-label">Real Actions</div>
            <div className="stat-val">{agent.stats.actionsCount}</div>
          </div>
          <div className="stat-cell">
            <div className="stat-label">Cost (USD)</div>
            <div className="stat-val">${agent.stats.costUsd.toFixed(5)}</div>
          </div>
          <div className="stat-cell">
            <div className="stat-label">Tokens (In / Out)</div>
            <div className="stat-val">
              {agent.stats.tokensIn} / {agent.stats.tokensOut}
            </div>
          </div>
          <div className="stat-cell">
            <div className="stat-label">Failures / Fixes</div>
            <div className="stat-val">
              {agent.stats.failures} / {agent.stats.recoveries}
            </div>
          </div>
        </div>

        <form className="redirect-box" onSubmit={handleRedirectSubmit}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 8
            }}
          >
            <span className="stat-label" style={{ margin: 0 }}>
              Live Redirect Agent
            </span>
            <select
              className="control-select"
              style={{ height: 26, fontSize: 11.5 }}
              value={targetSection}
              onChange={(e) => setTargetSection(e.target.value)}
            >
              {sections.map((s) => (
                <option key={s.sectionId} value={s.sectionId}>
                  #{s.sectionId}
                </option>
              ))}
            </select>
          </div>
          <textarea
            value={instruction}
            onChange={(e) => setInstruction(e.target.value)}
            placeholder={`Tell ${agent.name} to modify a section live (e.g. "Make the headline punchier and add an enterprise SLA guarantee")`}
          />
          <button
            type="submit"
            className="btn btn-primary"
            style={{ height: 32, justifyContent: "center" }}
            disabled={sending || !instruction.trim()}
          >
            <Send size={12} />
            {sending ? "Dispatching..." : `Redirect ${agent.name}`}
          </button>
        </form>

        <div>
          <div className="stat-label">Real Execution Logs ({agent.logs.length})</div>
          <div className="log-list">
            {[...agent.logs].reverse().map((log) => (
              <div key={log.id} className={`log-item ${log.level}`}>
                <div className="log-item-head">
                  <span>{log.message}</span>
                  <span className="mono" style={{ fontSize: 10, color: "#687385" }}>
                    {new Date(log.ts).toISOString().slice(11, 23)}
                  </span>
                </div>
                {log.detail && <div className="log-item-detail">{log.detail}</div>}
              </div>
            ))}
            {agent.logs.length === 0 && (
              <div className="mono" style={{ fontSize: 11.5, color: "#7C8799" }}>
                No execution events yet. Launch the swarm to inspect live traces.
              </div>
            )}
          </div>
        </div>
      </div>
    </aside>
  );
}
