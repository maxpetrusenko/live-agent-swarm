import { ChevronDown, ChevronUp, ShieldCheck } from "lucide-react";
import type {
  AgentState,
  ExecutionSpan,
  RunMetrics,
  VerificationCheck
} from "../types";

interface TelemetryDrawerProps {
  open: boolean;
  onToggle: () => void;
  metrics: RunMetrics;
  agents: AgentState[];
  spans: ExecutionSpan[];
  checks: VerificationCheck[];
  onSelectAgent: (id: string) => void;
}

export function TelemetryDrawer({
  open,
  onToggle,
  metrics,
  agents,
  spans,
  checks,
  onSelectAgent
}: TelemetryDrawerProps) {
  const minTs =
    metrics.startedAt ??
    (spans.length > 0 ? Math.min(...spans.map((s) => s.startedAt)) : Date.now());
  const maxTs = Math.max(
    minTs + 1000,
    metrics.endedAt ?? Date.now(),
    ...spans.map((s) => s.endedAt ?? Date.now())
  );
  const totalWindow = Math.max(1000, maxTs - minTs);

  return (
    <div className="telemetry-dock">
      <div className="telemetry-bar" onClick={onToggle}>
        <div className="telemetry-kpis">
          <span>
            Status <strong>{metrics.status.toUpperCase()}</strong>
          </span>
          <span>
            Elapsed <strong>{(metrics.elapsedMs / 1000).toFixed(1)}s</strong>
          </span>
          <span>
            Peak Concurrency <strong>{metrics.peakConcurrency}</strong>
          </span>
          <span>
            Overlapping Pairs <strong>{metrics.overlappingSpanPairs}</strong>
          </span>
          <span>
            Throughput <strong>{metrics.actionsPerSec} act/s</strong>
          </span>
          <span>
            Median Latency <strong>{metrics.medianActionLatencyMs}ms</strong>
          </span>
          <span>
            Failures / Recoveries{" "}
            <strong>
              {metrics.failureCount} / {metrics.recoveryCount}
            </strong>
          </span>
          <span>
            <ShieldCheck size={12} style={{ verticalAlign: "-2px", marginRight: 3 }} />
            Playwright{" "}
            <strong>
              {metrics.checksPassed}/{metrics.checksTotal}
            </strong>
          </span>
        </div>

        <button
          className="btn"
          style={{ height: 28, padding: "0 10px", fontSize: 11.5 }}
          onClick={(e) => {
            e.stopPropagation();
            onToggle();
          }}
        >
          {open ? <ChevronDown size={13} /> : <ChevronUp size={13} />}
          {open ? "Hide Proof" : "Concurrency & Checks"}
        </button>
      </div>

      {open && (
        <div className="telemetry-panel">
          <div className="telemetry-col">
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 10
              }}
            >
              <div className="stat-label" style={{ margin: 0 }}>
                Overlapping Real Execution Timestamps (Gantt Proof)
              </div>
              <div className="mono" style={{ fontSize: 10.5, color: "#556070" }}>
                0.0s -&gt; {(totalWindow / 1000).toFixed(1)}s | {metrics.overlappingSpanPairs} overlapping pairs
              </div>
            </div>

            {agents.map((agent) => {
              const agentSpans = spans.filter((s) => s.agentId === agent.id);
              return (
                <div
                  key={agent.id}
                  className="gantt-row"
                  style={{ cursor: "pointer" }}
                  onClick={() => onSelectAgent(agent.id)}
                >
                  <div className="gantt-label">
                    <span
                      className="agent-dot"
                      style={{ background: agent.color }}
                    />
                    <span>{agent.name}</span>
                  </div>
                  <div className="gantt-track">
                    {agentSpans.map((sp) => {
                      const leftPct = ((sp.startedAt - minTs) / totalWindow) * 100;
                      const end = sp.endedAt ?? maxTs;
                      const widthPct = Math.max(
                        1.2,
                        ((end - sp.startedAt) / totalWindow) * 100
                      );
                      return (
                        <div
                          key={sp.id}
                          className="gantt-bar"
                          style={{
                            left: `${Math.min(98.5, Math.max(0, leftPct))}%`,
                            width: `${Math.min(100 - leftPct, widthPct)}%`,
                            background:
                              sp.status === "failed" ? "#E5484D" : agent.color
                          }}
                          title={`${agent.name}: ${sp.kind} ${sp.sectionId} (${((sp.startedAt - minTs) / 1000).toFixed(2)}s -> ${((end - minTs) / 1000).toFixed(2)}s)`}
                        />
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="telemetry-col">
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 10
              }}
            >
              <div className="stat-label" style={{ margin: 0 }}>
                Deterministic Playwright BrowserContext Checks ({checks.length})
              </div>
              <div className="mono" style={{ fontSize: 10.5, color: "#059669" }}>
                {metrics.checksPassed}/{metrics.checksTotal} latest passed
              </div>
            </div>

            {[...checks].reverse().map((chk) => (
              <div
                key={chk.id}
                className={`check-row ${chk.passed ? "pass" : "fail"}`}
              >
                <div>
                  <div style={{ fontWeight: 600 }}>
                    [{chk.sectionId}] {chk.name}
                  </div>
                  <div className="mono" style={{ fontSize: 10.5, color: "#556070" }}>
                    {chk.detail}
                  </div>
                </div>
                <div
                  className="mono"
                  style={{
                    fontSize: 10.5,
                    fontWeight: 600,
                    color: chk.passed ? "#059669" : "#E5484D",
                    whiteSpace: "nowrap"
                  }}
                >
                  {chk.passed ? "PASS" : "FAIL"} {chk.latencyMs}ms
                </div>
              </div>
            ))}

            {checks.length === 0 && (
              <div className="mono" style={{ fontSize: 11.5, color: "#7C8799" }}>
                Playwright BrowserContexts will stream real click, type, layout, and console assertions here as components finish building.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
