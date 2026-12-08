import {
  Activity,
  AlertTriangle,
  ExternalLink,
  Layers,
  Play,
  Square
} from "lucide-react";
import type { AgentState, ProviderId, RunMetrics } from "../types";

interface TopBarProps {
  prompt: string;
  onPromptChange: (val: string) => void;
  agentCount: number;
  onAgentCountChange: (count: number) => void;
  provider: ProviderId;
  onProviderChange: (p: ProviderId) => void;
  metrics: RunMetrics | null;
  agents: AgentState[];
  selectedAgentId: string | null;
  onSelectAgent: (id: string) => void;
  onLaunch: () => void;
  onStop: () => void;
  onInjectFault: () => void;
  connected: boolean;
}

export function TopBar({
  prompt,
  onPromptChange,
  agentCount,
  onAgentCountChange,
  provider,
  onProviderChange,
  metrics,
  agents,
  selectedAgentId,
  onSelectAgent,
  onLaunch,
  onStop,
  onInjectFault,
  connected
}: TopBarProps) {
  const isRunning = metrics?.status === "running";
  const hasBuiltSite = (metrics?.totalActions ?? 0) > 0;

  return (
    <header className="topbar">
      <div className="topbar-main">
        <div className="brand-mark">
          <span className="brand-glyph">
            <Layers size={14} />
          </span>
          <span>Swarm Studio</span>
        </div>

        <input
          className="prompt-input"
          value={prompt}
          onChange={(e) => onPromptChange(e.target.value)}
          placeholder="Describe the website for the real agent swarm to build and verify..."
          aria-label="Website build prompt"
        />

        <div style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
          <input
            type="number"
            min={1}
            step={1}
            list="swarm-agent-presets"
            className="control-select mono"
            style={{ width: 92 }}
            value={agentCount}
            onChange={(e) => {
              const v = parseInt(e.target.value, 10);
              if (Number.isFinite(v) && v >= 1) onAgentCountChange(v);
            }}
            aria-label="Swarm agent count"
            disabled={isRunning}
            title="Number of concurrent swarm agents (unbounded)"
          />
          <datalist id="swarm-agent-presets">
            <option value="6" />
            <option value="8" />
            <option value="12" />
            <option value="16" />
            <option value="20" />
            <option value="32" />
            <option value="50" />
          </datalist>
        </div>

        <select
          className="control-select"
          value={provider}
          onChange={(e) => onProviderChange(e.target.value as ProviderId)}
          aria-label="LLM provider"
          disabled={isRunning}
        >
          <option value="deepseek">DeepSeek Stream</option>
          <option value="claude">Claude CLI (Max)</option>
          <option value="codex">Codex CLI (OAuth)</option>
        </select>

        {!isRunning ? (
          <button
            className="btn btn-primary"
            onClick={onLaunch}
            disabled={!connected}
          >
            <Play size={13} />
            Launch Swarm
          </button>
        ) : (
          <button className="btn btn-danger" onClick={onStop}>
            <Square size={13} />
            Stop
          </button>
        )}

        <button
          className="btn btn-danger"
          onClick={onInjectFault}
          disabled={!hasBuiltSite}
          title="Inject a real broken handler + overflow on disk so Playwright catches and an agent fixes it live"
        >
          <AlertTriangle size={13} />
          Inject Fault
        </button>

        <a
          className="btn"
          href="/site"
          target="_blank"
          rel="noreferrer"
          title="Open the real compiled HTML/CSS/JS site served from workspace/dist/index.html"
        >
          <ExternalLink size={13} />
          Built Site
        </a>
      </div>

      <div className="roster-strip">
        <div className="roster-agents">
          {agents.map((agent) => (
            <button
              key={agent.id}
              className={`agent-chip${selectedAgentId === agent.id ? " selected" : ""}${agent.paused ? " paused" : ""}`}
              onClick={() => onSelectAgent(agent.id)}
              title={`${agent.name} (${agent.role}) - ${agent.status}`}
            >
              <span
                className="agent-dot"
                style={{ background: agent.color }}
              />
              <span>{agent.name}</span>
              <span className="agent-chip-role">
                {agent.role === "qa-browser" ? "QA" : agent.role === "fixer" ? "FIX" : "BLD"}
              </span>
            </button>
          ))}
        </div>

        <div className="roster-summary">
          <span>
            <Activity size={12} style={{ verticalAlign: "-2px", marginRight: 4 }} />
            Active <strong>{metrics?.currentConcurrency ?? 0}</strong> / Peak{" "}
            <strong>{metrics?.peakConcurrency ?? 0}</strong>
          </span>
          <span>
            Checks{" "}
            <strong>
              {metrics?.checksPassed ?? 0}/{metrics?.checksTotal ?? 0}
            </strong>
          </span>
          <span>
            Cost <strong>${(metrics?.totalCostUsd ?? 0).toFixed(4)}</strong>
          </span>
          <span>
            Orca <strong>{metrics?.orcaConnected ? "READY" : "LOCAL"}</strong>
          </span>
        </div>
      </div>
    </header>
  );
}
